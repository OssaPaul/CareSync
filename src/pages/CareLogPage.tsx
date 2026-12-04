import React, { useCallback, useEffect, useState } from 'react';
import { ShiftAndVitalsLog } from '../components/care-log/ShiftAndVitalsLog';
import { PatientWithPathologies } from '../hooks/useHouseholdContext';
import { supabase } from '../lib/supabase';
import { CareShiftAndLog } from '../types/caresync';

interface CareLogPageProps {
  userId: string | null;
  selectedHouseholdId: string | null;
  selectedPatient: PatientWithPathologies | null;
  canRecordCare: boolean;
}

export const CareLogPage: React.FC<CareLogPageProps> = ({
  userId,
  selectedHouseholdId,
  selectedPatient,
  canRecordCare,
}) => {
  const [entries, setEntries] = useState<CareShiftAndLog[]>([]);
  const [memberNameMap, setMemberNameMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState<boolean>(false);

  const loadCareLogs = useCallback(async () => {
    if (!selectedHouseholdId || !selectedPatient) return;
    setLoading(true);
    try {
      const [logsRes, membersRes] = await Promise.all([
        supabase
          .from('care_shifts_and_logs')
          .select('*')
          .eq('patient_id', selectedPatient.id)
          .order('occurred_at', { ascending: false }),
        supabase
          .from('household_members')
          .select('id, full_name')
          .eq('household_id', selectedHouseholdId),
      ]);

      if (logsRes.error) throw new Error(logsRes.error.message);
      if (membersRes.error) throw new Error(membersRes.error.message);

      setEntries((logsRes.data ?? []) as CareShiftAndLog[]);

      const map: Record<string, string> = {};
      for (const m of (membersRes.data ?? []) as { id: string; full_name: string }[]) {
        map[m.id] = m.full_name;
      }
      setMemberNameMap(map);
    } finally {
      setLoading(false);
    }
  }, [selectedHouseholdId, selectedPatient]);

  useEffect(() => {
    void loadCareLogs();
  }, [loadCareLogs]);

  if (!selectedHouseholdId || !selectedPatient) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
        Selecciona un hogar y un paciente para ver y registrar la bitácora de cuidado.
      </div>
    );
  }

  const handleCreateEntry = async (
    payload: Omit<CareShiftAndLog, 'id' | 'created_at'>
  ) => {
    const { error } = await supabase.from('care_shifts_and_logs').insert(payload);
    if (error) throw new Error(error.message);
    await loadCareLogs();
  };

  if (loading && entries.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
        Cargando bitácora y signos vitales de {selectedPatient.full_name}...
      </div>
    );
  }

  return (
    <ShiftAndVitalsLog
      householdId={selectedHouseholdId}
      patientId={selectedPatient.id}
      patientName={selectedPatient.full_name}
      userId={userId}
      entries={entries}
      memberNameMap={memberNameMap}
      canRecordCare={canRecordCare}
      onCreateEntry={handleCreateEntry}
    />
  );
};