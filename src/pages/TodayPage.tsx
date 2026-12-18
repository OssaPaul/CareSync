import React from 'react';
import { DayStatusView } from '../components/dashboard/DayStatusView';
import { Household, PatientWithPathologies } from '../hooks/useHouseholdContext';
import { useDaySummary } from '../hooks/useDaySummary';

import { SubscriptionSummary } from '../lib/subscription';

interface TodayPageProps {
  userId: string | null;
  households: Household[];
  selectedHouseholdId: string | null;
  onSelectHousehold: (id: string) => void;
  patients: PatientWithPathologies[];
  selectedPatient: PatientWithPathologies | null;
  onSelectPatient: (id: string) => void;
  canRecordCare: boolean;
  subscriptionSummary?: SubscriptionSummary | null;
  isSubscriptionBlocked?: boolean;
  onNavigateToTab: (tab: 'medications' | 'appointments' | 'carelog' | 'vault' | 'patient') => void;
}

export const TodayPage: React.FC<TodayPageProps> = ({
  userId,
  selectedHouseholdId,
  selectedPatient,
  canRecordCare,
  subscriptionSummary = null,
  isSubscriptionBlocked = false,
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

  const effectiveCanRecordCare = canRecordCare && !isSubscriptionBlocked;

  return (
    <div className="space-y-4">
      {subscriptionSummary?.graceDaysRemaining !== null &&
        subscriptionSummary?.graceDaysRemaining !== undefined && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <span>
              Periodo de gracia activo: quedan <strong>{subscriptionSummary.graceDaysRemaining}</strong>{' '}
              días para reportar el pago.
            </span>
            <button
              type="button"
              onClick={() => onNavigateToTab('patient')}
              className="rounded-lg bg-amber-400 px-3 py-1 font-semibold text-slate-950"
            >
              Ver suscripción
            </button>
          </div>
        )}

      {isSubscriptionBlocked && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <span>
            Suscripción pendiente de pago o cancelada. El registro operativo está bloqueado hasta
            reportar el comprobante.
          </span>
          <button
            type="button"
            onClick={() => onNavigateToTab('patient')}
            className="rounded-lg bg-rose-400 px-3 py-1 font-semibold text-slate-950"
          >
            Reportar pago
          </button>
        </div>
      )}

      <DayStatusView
        patientName={selectedPatient.full_name}
        loading={loading}
        error={error}
        alerts={alerts}
        pendingLogs={pendingLogs}
        completedLogs={completedLogs}
        upcomingAppointments={upcomingAppointments}
        todayCareLogs={todayCareLogs}
        canRecordCare={effectiveCanRecordCare}
        onMarkDose={(log, status) => markDoseStatus(log, status, userId)}
        onNavigateToTab={onNavigateToTab}
      />
    </div>
  );
};