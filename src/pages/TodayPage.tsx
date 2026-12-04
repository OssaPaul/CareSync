import React from 'react';
import { DayStatusView } from '../components/dashboard/DayStatusView';
import { PatientWithPathologies } from '../hooks/useHouseholdContext';
import { useDaySummary } from '../hooks/useDaySummary';

import { Household } from '../hooks/useHouseholdContext';

interface TodayPageProps {
  userId: string | null;
  households: Household[];
  selectedHouseholdId: string | null;
  onSelectHousehold: (id: string) => void;
  patients: PatientWithPathologies[];
  selectedPatient: PatientWithPathologies | null;
  onSelectPatient: (id: string) => void;
  canRecordCare: boolean;
  onNavigateToTab: (tab: 'medications' | 'appointments' | 'carelog' | 'vault' | 'patient') => void;
}

export const TodayPage: React.FC<TodayPageProps> = ({
  userId,
  selectedHouseholdId,
  selectedPatient,
  canRecordCare,
  onNavigateToTab,
}) => {
  const {
    loading,
    error,
    alerts,
    pendingLogs,
    completedLogs,
    upcomingAppointments,
    todayCareLogs,
    markDoseStatus,
  } = useDaySummary(selectedPatient?.id ?? null, selectedHouseholdId);

  if (!selectedPatient) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-center">
        <h2 className="text-lg font-bold text-white">No hay pacientes registrados aún</h2>
        <p className="mt-1 text-sm text-slate-400">
          Registra al primer paciente del hogar con su EPS, tipo de sangre y patologías.
        </p>
        <button
          type="button"
          onClick={() => onNavigateToTab('patient')}
          className="mt-4 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
        >
          Ir a Ficha del Paciente
        </button>
      </div>
    );
  }

  return (
    <DayStatusView
      patientName={selectedPatient.full_name}
      loading={loading}
      error={error}
      alerts={alerts}
      pendingLogs={pendingLogs}
      completedLogs={completedLogs}
      upcomingAppointments={upcomingAppointments}
      todayCareLogs={todayCareLogs}
      canRecordCare={canRecordCare}
      onMarkDose={(log, status) => markDoseStatus(log, status, userId)}
      onNavigateToTab={onNavigateToTab}
    />
  );
};