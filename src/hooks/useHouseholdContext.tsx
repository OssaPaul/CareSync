import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  Household,
  HouseholdMember,
  HouseholdRole,
  Patient,
  PatientPathology,
  SubscriptionPlanCode,
} from '../types/caresync';
import {
  buildSubscriptionSummary,
  SubscriptionApiResponse,
  SubscriptionSummary,
} from '../lib/subscription';

export type { Household };

export interface PatientWithPathologies extends Patient {
  pathologies: PatientPathology[];
}

interface HouseholdMembershipRow {
  household_id: string;
  role: HouseholdRole;
  full_name: string;
  households: Household | Household[] | null;
}

const STORAGE_HOUSEHOLD_KEY = 'caresync_selected_household_id';
const STORAGE_PATIENT_KEY = 'caresync_selected_patient_id';

export function useHouseholdContext() {
  const [userId, setUserId] = useState<string | null>(null);
  const [memberships, setMemberships] = useState<HouseholdMember[]>([]);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [selectedHouseholdId, setSelectedHouseholdIdState] = useState<string | null>(
    () => localStorage.getItem(STORAGE_HOUSEHOLD_KEY)
  );
  const [patients, setPatients] = useState<PatientWithPathologies[]>([]);
  const [selectedPatientId, setSelectedPatientIdState] = useState<string | null>(
    () => localStorage.getItem(STORAGE_PATIENT_KEY)
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [subscriptionSummary, setSubscriptionSummary] = useState<SubscriptionSummary | null>(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState<boolean>(false);

  const selectedHouseholdRef = useRef<string | null>(selectedHouseholdId);
  selectedHouseholdRef.current = selectedHouseholdId;
  const initialAuthSyncDoneRef = useRef<boolean>(false);

  const setSelectedHouseholdId = useCallback((id: string | null) => {
    setSelectedHouseholdIdState(id);
    setSelectedPatientIdState(null);
    localStorage.removeItem(STORAGE_PATIENT_KEY);
    if (id) {
      localStorage.setItem(STORAGE_HOUSEHOLD_KEY, id);
    } else {
      localStorage.removeItem(STORAGE_HOUSEHOLD_KEY);
    }
  }, []);

  const setSelectedPatientId = useCallback((id: string | null) => {
    setSelectedPatientIdState(id);
    if (id) {
      localStorage.setItem(STORAGE_PATIENT_KEY, id);
    } else {
      localStorage.removeItem(STORAGE_PATIENT_KEY);
    }
  }, []);

  const loadPatientsForHousehold = useCallback(
    async (householdId: string) => {
      const { data: patientsData, error: patError } = await supabase
        .from('patients')
        .select('*')
        .eq('household_id', householdId)
        .eq('is_active', true)
        .order('created_at', { ascending: true });

      if (patError) {
        throw new Error(patError.message);
      }

      const list = (patientsData ?? []) as Patient[];
      if (list.length === 0) {
        setPatients([]);
        setSelectedPatientId(null);
        return;
      }

      const patientIds = list.map((p) => p.id);
      const { data: pathologiesData, error: pathError } = await supabase
        .from('patient_pathologies')
        .select('*')
        .in('patient_id', patientIds)
        .order('created_at', { ascending: false });

      if (pathError) {
        console.warn('No se pudieron cargar patologías:', pathError.message);
      }

      const byPatient = new Map<string, PatientPathology[]>();
      for (const item of (pathologiesData ?? []) as PatientPathology[]) {
        const arr = byPatient.get(item.patient_id) ?? [];
        arr.push(item);
        byPatient.set(item.patient_id, arr);
      }

      const enriched: PatientWithPathologies[] = list.map((p) => ({
        ...p,
        pathologies: byPatient.get(p.id) ?? [],
      }));

      setPatients(enriched);

      const currentStoredPatientId = localStorage.getItem(STORAGE_PATIENT_KEY);
      const validPrev =
        currentStoredPatientId && enriched.some((p) => p.id === currentStoredPatientId);
      const nextPatientId = validPrev ? currentStoredPatientId : enriched[0]?.id ?? null;
      setSelectedPatientId(nextPatientId);
    },
    [setSelectedPatientId]
  );

  const loadSubscriptionForHousehold = useCallback(async (householdId: string) => {
    setSubscriptionLoading(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      const res = await fetch(
        `/api/subscription?household_id=${encodeURIComponent(householdId)}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }
      );

      if (!res.ok) {
        throw new Error('No se pudo consultar la suscripción del hogar');
      }

      const payload = (await res.json()) as SubscriptionApiResponse;
      if (payload.ok) {
        setSubscriptionSummary(buildSubscriptionSummary(payload));
      }
    } catch (err) {
      console.warn('Error cargando suscripción:', err);
    } finally {
      setSubscriptionLoading(false);
    }
  }, []);

  const loadHouseholdsAndMemberships = useCallback(
    async (uid: string) => {
      const { data, error: memError } = await supabase
        .from('household_members')
        .select('household_id, role, full_name, households(*)')
        .eq('user_id', uid)
        .eq('is_active', true);

      if (memError) {
        throw new Error(memError.message);
      }

      const rows = (data ?? []) as unknown as HouseholdMembershipRow[];
      const extractedHouseholds: Household[] = [];
      const extractedMembers: HouseholdMember[] = [];

      for (const row of rows) {
        const h = Array.isArray(row.households) ? row.households[0] : row.households;
        if (h) {
          extractedHouseholds.push(h);
        }
        extractedMembers.push({
          id: `${row.household_id}_${uid}`,
          household_id: row.household_id,
          user_id: uid,
          full_name: row.full_name,
          role: row.role,
          is_active: true,
          created_at: '',
          updated_at: '',
        });
      }

      setHouseholds(extractedHouseholds);
      setMemberships(extractedMembers);

      const currentStoredId = selectedHouseholdRef.current;
      const validStoredHousehold =
        currentStoredId && extractedHouseholds.some((h) => h.id === currentStoredId);
      const nextHouseholdId = validStoredHousehold
        ? currentStoredId
        : extractedHouseholds[0]?.id ?? null;

      setSelectedHouseholdId(nextHouseholdId);

      if (nextHouseholdId) {
        await loadPatientsForHousehold(nextHouseholdId);
        await loadSubscriptionForHousehold(nextHouseholdId);
      } else {
        setPatients([]);
        setSelectedPatientId(null);
        setSubscriptionSummary(null);
      }
    },
    [
      loadPatientsForHousehold,
      loadSubscriptionForHousehold,
      setSelectedHouseholdId,
      setSelectedPatientId,
    ]
  );

  const reportPayment = useCallback(
    async (params: {
      plan_code: SubscriptionPlanCode;
      amount_cop: number;
      payment_method?: string;
      payment_reference?: string;
      proof_url?: string;
      notes?: string;
    }) => {
      const householdId = selectedHouseholdRef.current;
      if (!householdId) {
        throw new Error('No hay un hogar seleccionado');
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;

      const res = await fetch('/api/subscription/report-payment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          household_id: householdId,
          ...params,
        }),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo reportar el pago');
      }

      await loadSubscriptionForHousehold(householdId);
      return data;
    },
    [loadSubscriptionForHousehold]
  );

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const uid = authData.user?.id ?? null;
      setUserId(uid);

      if (!uid) {
        setHouseholds([]);
        setMemberships([]);
        setPatients([]);
        setSelectedPatientId(null);
        setSubscriptionSummary(null);
        return;
      }

      await loadHouseholdsAndMemberships(uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando contexto del hogar');
    } finally {
      setLoading(false);
    }
  }, [loadHouseholdsAndMemberships, setSelectedPatientId]);

  useEffect(() => {
    let active = true;

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      if (event === 'INITIAL_SESSION') {
        initialAuthSyncDoneRef.current = true;
        void refreshAll();
      } else if (event === 'SIGNED_IN') {
        if (!session?.user?.id) return;
        void refreshAll();
      } else if (event === 'SIGNED_OUT') {
        setUserId(null);
        setHouseholds([]);
        setMemberships([]);
        setPatients([]);
        setSelectedPatientId(null);
        setSubscriptionSummary(null);
      }
    });

    const fallbackTimer = window.setTimeout(() => {
      if (active && !initialAuthSyncDoneRef.current) {
        initialAuthSyncDoneRef.current = true;
        void refreshAll();
      }
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      authListener.subscription.unsubscribe();
    };
  }, [refreshAll, setSelectedPatientId]);

  const activeHousehold = useMemo(
    () => households.find((h) => h.id === selectedHouseholdId) ?? null,
    [households, selectedHouseholdId]
  );

  const activeMember = useMemo(
    () => memberships.find((m) => m.household_id === selectedHouseholdId) ?? null,
    [memberships, selectedHouseholdId]
  );

  const currentRole: HouseholdRole | null = activeMember?.role ?? null;
  const isAdmin = currentRole === 'admin';
  const isCaregiver = currentRole === 'caregiver';
  const isViewer = currentRole === 'viewer';

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) ?? null,
    [patients, selectedPatientId]
  );

  return {
    userId,
    loading,
    error,
    households,
    activeHousehold,
    selectedHouseholdId,
    setSelectedHouseholdId,
    currentRole,
    canManageConfig: isAdmin,
    canManageMembers: isAdmin,
    canRecordCare: isAdmin || isCaregiver,
    isViewer,
    patients,
    selectedPatient,
    selectedPatientId,
    setSelectedPatientId,
    subscriptionSummary,
    subscriptionLoading,
    canAddPatient: subscriptionSummary?.canAddPatient ?? false,
    isSubscriptionBlocked: subscriptionSummary?.isBlocked ?? false,
    refreshSubscription: () =>
      selectedHouseholdId ? loadSubscriptionForHousehold(selectedHouseholdId) : Promise.resolve(),
    reportPayment,
    refreshAll,
    refreshPatients: () =>
      selectedHouseholdId ? loadPatientsForHousehold(selectedHouseholdId) : Promise.resolve(),
  };
}
