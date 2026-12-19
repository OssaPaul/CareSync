import React from 'react';
import { KardexList } from '../components/medications/KardexList';
import { PatientWithPathologies } from '../hooks/useHouseholdContext';
import { useDaySummary } from '../hooks/useDaySummary';
import { supabase } from '../lib/supabase';
import { Medication } from '../types/caresync';

interface MedicationsPageProps {
  userId: string | null;
  selectedHouseholdId: string | null;
  selectedPatient: PatientWithPathologies | null;
  canManageConfig: boolean;
  canRecordCare: boolean;
}

export const MedicationsPage: React.FC<MedicationsPageProps> = ({
  userId,
  selectedHouseholdId,
  selectedPatient,
  canManageConfig,
  canRecordCare,
}) => {
  const {
    medications,
    pendingLogs,
    completedLogs,
    markDoseStatus,
    refreshDay,
  } = useDaySummary(selectedPatient?.id ?? null, selectedHouseholdId);

  if (!selectedPatient) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
        Selecciona o registra un paciente para administrar su Kardex de medicamentos.
      </div>
    );
  }

  const handleCreateMedication = async (
    payload: Omit<Medication, 'id' | 'created_at' | 'updated_at'>
  ) => {
    const validPathologyIds = new Set(
      (selectedPatient.pathologies ?? [])
        .filter((p) => p.patient_id === selectedPatient.id)
        .map((p) => p.id)
    );

    if (payload.pathology_id && !validPathologyIds.has(payload.pathology_id)) {
      throw new Error(
        'La patología seleccionada no pertenece al paciente activo. Selecciona una patología válida.'
      );
    }

    const { error } = await supabase.from('medications').insert({
      ...payload,
      patient_id: selectedPatient.id,
      pathology_id: payload.pathology_id || null,
      requires_alert_control: payload.requires_alert_control ?? true,
    });
	if (error) throw new Error(error.message);
    await handleGenerateTodayDoses({
      ...(payload as Medication),
      id: '',
      created_at: '',
      updated_at: '',
    }).catch(() => undefined);
    await refreshDay();
  };

  const handleGenerateTodayDoses = async (medication: Medication) => {
    if (!medication.schedule_times || medication.schedule_times.length === 0) return;

    const now = new Date();
    const existingLogs = [...pendingLogs, ...completedLogs].filter(
      (l) => l.medication_id === medication.id
    );

    const rowsToInsert = medication.schedule_times
      .map((hhmm) => {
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
        return scheduled.toISOString();
      })
      .filter((iso) => !existingLogs.some((ex) => ex.scheduled_for === iso))
      .map((scheduled_for) => ({
        medication_id: medication.id,
        patient_id: medication.patient_id,
        scheduled_for,
        status: 'pending' as const,
      }));

    if (rowsToInsert.length > 0) {
      const { error } = await supabase.from('medication_logs').insert(rowsToInsert);
      if (error) throw new Error(error.message);
      await refreshDay();
    }
  };

  return (
    <KardexList
      patientId={selectedPatient.id}
      patientName={selectedPatient.full_name}
      pathologies={selectedPatient.pathologies}
      medications={medications}
      todayLogs={[...pendingLogs, ...completedLogs]}
      canManageConfig={canManageConfig}
      canRecordCare={canRecordCare}
      onCreateMedication={handleCreateMedication}
      onGenerateTodayDoses={handleGenerateTodayDoses}
      onMarkDose={(log, status) => markDoseStatus(log, status, userId)}
    />
  );
};