import React, { useState } from 'react';
import {
  DayAlert,
  EnrichedMedicationLog,
} from '../../hooks/useDaySummary';
import {
  AppointmentAndAuthorization,
  CareShiftAndLog,
} from '../../types/caresync';

interface DayStatusViewProps {
  patientName: string;
  loading: boolean;
  error: string | null;
  alerts: DayAlert[];
  pendingLogs: EnrichedMedicationLog[];
  completedLogs: EnrichedMedicationLog[];
  upcomingAppointments: AppointmentAndAuthorization[];
  todayCareLogs: CareShiftAndLog[];
  canRecordCare: boolean;
  onMarkDose: (log: EnrichedMedicationLog, status: 'administered' | 'skipped') => Promise<void>;
  onNavigateToTab: (tab: 'medications' | 'appointments' | 'carelog' | 'vault') => void;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-CO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DayStatusView: React.FC<DayStatusViewProps> = ({
  patientName,
  loading,
  error,
  alerts,
  pendingLogs,
  completedLogs,
  upcomingAppointments,
  todayCareLogs,
  canRecordCare,
  onMarkDose,
  onNavigateToTab,
}) => {
  const [busyLogId, setBusyLogId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleAction = async (
    log: EnrichedMedicationLog,
    status: 'administered' | 'skipped'
  ) => {
    setBusyLogId(log.id);
    setActionError(null);
    try {
      await onMarkDose(log, status);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'No se pudo registrar la toma');
    } finally {
      setBusyLogId(null);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center text-sm text-slate-400">
        Cargando estado del día de {patientName}...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {(error || actionError) && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error ?? actionError}
        </div>
      )}

      {/* Resumen numérico rápido */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Pendientes hoy</p>
          <p className="mt-1 text-2xl font-bold text-amber-300">{pendingLogs.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Cumplidos hoy</p>
          <p className="mt-1 text-2xl font-bold text-emerald-400">{completedLogs.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Atención urgente</p>
          <p className="mt-1 text-2xl font-bold text-rose-400">{alerts.length}</p>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <p className="text-xs text-slate-400">Citas (72h)</p>
          <p className="mt-1 text-2xl font-bold text-sky-400">{upcomingAppointments.length}</p>
        </div>
      </div>

      {/* Bloque 1: Atención Urgente / Alertas */}
      {alerts.length > 0 && (
        <section className="rounded-2xl border border-rose-500/40 bg-rose-950/20 p-5">
          <h2 className="text-base font-bold text-rose-200">
            Requiere atención hoy ({alerts.length})
          </h2>
          <div className="mt-3 space-y-2.5">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl border border-rose-500/30 bg-slate-900/90 p-3.5"
              >
                <p className="text-sm font-semibold text-white">{alert.title}</p>
                <p className="mt-0.5 text-xs text-slate-300">{alert.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bloque 2: Pendientes de Hoy (Botones grandes cero fricción) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">
            Pendiente hoy ({pendingLogs.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigateToTab('medications')}
            className="text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            Ver kardex completo →
          </button>
        </div>

        {pendingLogs.length === 0 ? (
          <p className="mt-3 rounded-xl border border-slate-800 bg-slate-800/40 p-4 text-sm text-slate-300">
            No hay tomas pendientes registradas para hoy.
          </p>
        ) : (
          <div className="mt-3 space-y-3">
            {pendingLogs.map((log) => {
              const isBusy = busyLogId === log.id;
              return (
                <div
                  key={log.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-800/70 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-xs font-bold text-amber-300">
                        {formatTime(log.scheduled_for)}
                      </span>
                      <p className="text-base font-bold text-white">{log.medication_name}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">
                      Dosis: <span className="font-medium text-white">{log.dosage}</span> · Vía:{' '}
                      {log.route}
                    </p>
                  </div>

                  {canRecordCare && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction(log, 'administered')}
                        className="min-h-[44px] flex-1 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50 sm:flex-none"
                      >
                        {isBusy ? 'Guardando...' : '✓ Marcar tomada'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAction(log, 'skipped')}
                        className="min-h-[44px] rounded-xl border border-slate-600 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 disabled:opacity-50"
                      >
                        Omitir
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bloque 3: Próximas Citas y Preparación */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">Citas y exámenes próximos</h2>
          <button
            type="button"
            onClick={() => onNavigateToTab('appointments')}
            className="text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            Gestionar citas →
          </button>
        </div>

        {upcomingAppointments.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">
            Sin citas ni exámenes programados en las próximas 72 horas.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {upcomingAppointments.map((appt) => (
              <div
                key={appt.id}
                className="rounded-xl border border-slate-800 bg-slate-800/50 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white">{appt.title}</p>
                  <span className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300">
                    {formatDateTime(appt.scheduled_at)}
                  </span>
                </div>
                {appt.dietary_or_prep_instructions && (
                  <p className="mt-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200">
                    Preparación: {appt.dietary_or_prep_instructions}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bloque 4: Ya cumplido hoy (Trazabilidad de quién y cuándo) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <h2 className="text-base font-bold text-white">
          Ya cumplido hoy ({completedLogs.length})
        </h2>

        {completedLogs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">Aún no hay tomas registradas hoy.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {completedLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-800/40 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{log.medication_name}</span>{' '}
                  <span className="text-slate-400">({log.dosage})</span>
                </div>
                <div className="text-slate-300">
                  {log.status === 'administered' ? (
                    <span className="text-emerald-300">
                      ✓ Administrada{' '}
                      {log.administered_at ? `a las ${formatTime(log.administered_at)}` : ''}{' '}
                      {log.administered_by_name ? `por ${log.administered_by_name}` : ''}
                    </span>
                  ) : (
                    <span className="text-amber-300">Omitida</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bloque 5: Últimas novedades y signos vitales de hoy */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-white">
            Bitácora y signos vitales de hoy ({todayCareLogs.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigateToTab('carelog')}
            className="text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            Registrar novedad / signos →
          </button>
        </div>

        {todayCareLogs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-400">Sin registros en la bitácora de hoy.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {todayCareLogs.slice(0, 5).map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-800 bg-slate-800/40 p-3 text-xs"
              >
                <div className="flex items-center justify-between text-slate-400">
                  <span className="uppercase tracking-wide text-sky-300">{entry.entry_type}</span>
                  <span>{formatTime(entry.occurred_at)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-200">{entry.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};