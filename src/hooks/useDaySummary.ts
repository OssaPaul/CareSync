import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  AppointmentAndAuthorization,
  CareShiftAndLog,
  Medication,
  MedicationLog,
} from '../types/caresync';

export interface EnrichedMedicationLog extends MedicationLog {
  medication_name: string;
  dosage: string;
  route: string;
  administered_by_name: string | null;
}

export interface DayAlert {
  id: string;
  severity: 'high' | 'medium';
  category: 'stock' | 'authorization' | 'expiration' | 'appointment_prep' | 'urgent_note';
  title: string;
  detail: string;
}

function getTodayBounds(): { startIso: string; endIso: string; todayDate: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return {
    startIso: start.toISOString(),
    endIso: end.toISOString(),
    todayDate: `${yyyy}-${mm}-${dd}`,
  };
}

function addDaysDateString(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function buildTodayDoseRows(medsList: Medication[], todayDate: string) {
  const now = new Date();
  const rows: Array<{
    medication_id: string;
    patient_id: string;
    scheduled_for: string;
    status: 'pending';
  }> = [];

  for (const med of medsList) {
    if (!med.is_active) continue;
    if (med.start_date && todayDate < med.start_date) continue;
    if (med.end_date && todayDate > med.end_date) continue;
    if (!med.schedule_times || med.schedule_times.length === 0) continue;

    for (const hhmm of med.schedule_times) {
      if (!/^\d{2}:\d{2}$/.test(hhmm)) continue;
      const [hh, mm] = hhmm.split(':').map(Number);
      const scheduled = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        hh || 0,
        mm || 0,
        0,
        0
      );
      rows.push({
        medication_id: med.id,
        patient_id: med.patient_id,
        scheduled_for: scheduled.toISOString(),
        status: 'pending',
      });
    }
  }

  return rows;
}

export function useDaySummary(patientId: string | null, householdId: string | null) {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [todayLogs, setTodayLogs] = useState<EnrichedMedicationLog[]>([]);
  const [upcomingAppointments, setUpcomingAppointments] = useState<
    AppointmentAndAuthorization[]
  >([]);
  const [todayCareLogs, setTodayCareLogs] = useState<CareShiftAndLog[]>([]);
  const [alerts, setAlerts] = useState<DayAlert[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const autoSeededKeyRef = useRef<string | null>(null);
  //const seedingInFlightRef = useRef>>(new Map());
  const seedingInFlightRef = useRef(new Map<string, Promise<void>>());

  const loadDayData = useCallback(async () => {
    if (!patientId || !householdId) {
      setMedications([]);
      setTodayLogs([]);
      setUpcomingAppointments([]);
      setTodayCareLogs([]);
      setAlerts([]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { startIso, endIso, todayDate } = getTodayBounds();
      const in7DaysDate = addDaysDateString(7);
      const in3DaysIso = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();

      const [medsRes, logsRes, membersRes, apptsRes, careRes] = await Promise.all([
        supabase
          .from('medications')
          .select('*')
          .eq('patient_id', patientId)
          .eq('is_active', true)
          .order('medication_name', { ascending: true }),
        supabase
          .from('medication_logs')
          .select('*')
          .eq('patient_id', patientId)
          .gte('scheduled_for', startIso)
          .lte('scheduled_for', endIso)
          .order('scheduled_for', { ascending: true }),
        supabase
          .from('household_members')
          .select('id, full_name')
          .eq('household_id', householdId),
        supabase
          .from('appointments_and_authorizations')
          .select('*')
          .eq('patient_id', patientId)
          .in('status', ['programada', 'confirmada'])
          .gte('scheduled_at', startIso)
          .lte('scheduled_at', in3DaysIso)
          .order('scheduled_at', { ascending: true }),
        supabase
          .from('care_shifts_and_logs')
          .select('*')
          .eq('patient_id', patientId)
          .eq('event_date', todayDate)
          .order('occurred_at', { ascending: false }),
      ]);

      if (medsRes.error) throw new Error(medsRes.error.message);
      if (logsRes.error) throw new Error(logsRes.error.message);
      if (membersRes.error) throw new Error(membersRes.error.message);
      if (apptsRes.error) throw new Error(apptsRes.error.message);
      if (careRes.error) throw new Error(careRes.error.message);

      const medsList = (medsRes.data ?? []) as Medication[];
      let logsList = (logsRes.data ?? []) as MedicationLog[];
	  //**INICIO
      const seedKey = `${patientId}:${todayDate}`;
      if (autoSeededKeyRef.current !== seedKey && medsList.length > 0) {
        let activeSeed = seedingInFlightRef.current.get(seedKey);

        if (!activeSeed) {
          activeSeed = (async () => {
            const { data: latestLogs, error: latestErr } = await supabase
              .from('medication_logs')
              .select('*')
              .eq('patient_id', patientId)
              .gte('scheduled_for', startIso)
              .lte('scheduled_for', endIso);

            if (latestErr) return;

            const currentLogs = (latestLogs ?? []) as MedicationLog[];
            const candidateRows = buildTodayDoseRows(medsList, todayDate);
            const existingKeys = new Set(
              currentLogs.map(
                (l) => `${l.medication_id}|${new Date(l.scheduled_for).getTime()}`
              )
            );

            const missingRows = candidateRows.filter(
              (r) =>
                !existingKeys.has(
                  `${r.medication_id}|${new Date(r.scheduled_for).getTime()}`
                )
            );

            if (missingRows.length > 0) {
              const { error: insErr } = await supabase
                .from('medication_logs')
                .insert(missingRows);
              if (insErr) return;
            }

            autoSeededKeyRef.current = seedKey;
          })().finally(() => {
            seedingInFlightRef.current.delete(seedKey);
          });

          seedingInFlightRef.current.set(seedKey, activeSeed);
        }

        await activeSeed;

        const refreshedLogs = await supabase
          .from('medication_logs')
          .select('*')
          .eq('patient_id', patientId)
          .gte('scheduled_for', startIso)
          .lte('scheduled_for', endIso)
          .order('scheduled_for', { ascending: true });
        if (!refreshedLogs.error && refreshedLogs.data) {
          logsList = refreshedLogs.data as MedicationLog[];
        }
      }
      const apptsList = (apptsRes.data ?? []) as AppointmentAndAuthorization[];
      const careList = (careRes.data ?? []) as CareShiftAndLog[];

      const medMap = new Map<string, Medication>();
      for (const m of medsList) medMap.set(m.id, m);

      const memberMap = new Map<string, string>();
      for (const mem of (membersRes.data ?? []) as { id: string; full_name: string }[]) {
        memberMap.set(mem.id, mem.full_name);
      }

      const enrichedLogs: EnrichedMedicationLog[] = logsList.map((log) => {
        const med = medMap.get(log.medication_id);
        return {
          ...log,
          medication_name: med?.medication_name ?? 'Medicamento',
          dosage: med?.dosage ?? '',
          route: med?.route ?? 'Oral',
          administered_by_name: log.administered_by_member_id
            ? memberMap.get(log.administered_by_member_id) ?? 'Cuidador'
            : null,
        };
      });

      // Construcción de alertas urgentes sin ruido
      const computedAlerts: DayAlert[] = [];

      for (const med of medsList) {
        if (med.stock_quantity <= med.low_stock_threshold) {
          computedAlerts.push({
            id: `stock-${med.id}`,
            severity: med.stock_quantity === 0 ? 'high' : 'medium',
            category: 'stock',
            title: `Inventario bajo: ${med.medication_name}`,
            detail: `Quedan ${med.stock_quantity} ${med.stock_unit} (umbral: ${med.low_stock_threshold}).`,
          });
        }

        if (med.expiration_date && med.expiration_date <= in7DaysDate) {
          computedAlerts.push({
            id: `exp-${med.id}`,
            severity: med.expiration_date <= todayDate ? 'high' : 'medium',
            category: 'expiration',
            title: `Vencimiento próximo: ${med.medication_name}`,
            detail: `Fecha de vencimiento registrada: ${med.expiration_date}.`,
          });
        }

        if (
          med.requires_authorization &&
          (med.authorization_status === 'pendiente_solicitud' ||
            med.authorization_status === 'vencida' ||
            (med.renewal_alert_date && med.renewal_alert_date <= todayDate))
        ) {
          computedAlerts.push({
            id: `auth-med-${med.id}`,
            severity: 'high',
            category: 'authorization',
            title: `Renovación / Autorización: ${med.medication_name}`,
            detail: `Estado: ${med.authorization_status}${
              med.renewal_alert_date ? ` · Alerta desde ${med.renewal_alert_date}` : ''
            }.`,
          });
		  
        }
      }

      for (const appt of apptsList) {
        if (appt.dietary_or_prep_instructions) {
          computedAlerts.push({
            id: `prep-${appt.id}`,
            severity: 'high',
            category: 'appointment_prep',
            title: `Preparación previa: ${appt.title}`,
            detail: appt.dietary_or_prep_instructions,
          });
        }
        if (
          appt.authorization_status === 'pendiente' ||
          appt.authorization_status === 'rechazada' ||
          appt.authorization_status === 'vencida'
        ) {
          computedAlerts.push({
            id: `appt-auth-${appt.id}`,
            severity: 'high',
            category: 'authorization',
            title: `Autorización ${appt.authorization_status}: ${appt.title}`,
            detail: appt.authorization_due_date
              ? `Fecha límite: ${appt.authorization_due_date}`
              : 'Revisar soporte antes de asistir.',
          });
        }
      }

      for (const note of careList) {
        if (note.requires_urgent_attention) {
          computedAlerts.push({
            id: `urgent-${note.id}`,
            severity: 'high',
            category: 'urgent_note',
            title: 'Novedad marcada como urgente hoy',
            detail: note.description,
          });
        }
      }

      setMedications(medsList);
      setTodayLogs(enrichedLogs);
      setUpcomingAppointments(apptsList);
      setTodayCareLogs(careList);
      setAlerts(computedAlerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando el estado del día');
    } finally {
      setLoading(false);
    }
  }, [patientId, householdId]);

  useEffect(() => {
    void loadDayData();
  }, [loadDayData]);

  const markDoseStatus = useCallback(
    async (
      log: EnrichedMedicationLog,
      newStatus: 'administered' | 'skipped',
      userId: string | null
    ) => {
      if (!householdId || !userId) return;

      // Resolver member_id real del usuario en este hogar
      const { data: memberRow } = await supabase
        .from('household_members')
        .select('id')
        .eq('household_id', householdId)
        .eq('user_id', userId)
        .maybeSingle();

      const { error: updError } = await supabase
        .from('medication_logs')
        .update({
          status: newStatus,
          administered_at: newStatus === 'administered' ? new Date().toISOString() : null,
          administered_by_member_id: memberRow?.id ?? null,
        })
        .eq('id', log.id);

      if (updError) {
        throw new Error(updError.message);
      }

      // Descontar 1 unidad del stock si pasó de pendiente a administrada
      if (newStatus === 'administered' && log.status !== 'administered') {
        const med = medications.find((m) => m.id === log.medication_id);
        if (med && med.stock_quantity > 0) {
          await supabase
            .from('medications')
            .update({ stock_quantity: Math.max(0, Number(med.stock_quantity) - 1) })
            .eq('id', med.id);
        }
      }

      await loadDayData();
    },
    [householdId, medications, loadDayData]
  );

  const pendingLogs = todayLogs.filter((l) => l.status === 'pending');
  const completedLogs = todayLogs.filter((l) => l.status !== 'pending');

  return {
    loading,
    error,
    medications,
    pendingLogs,
    completedLogs,
    upcomingAppointments,
    todayCareLogs,
    alerts,
    markDoseStatus,
    refreshDay: loadDayData,
  };
}