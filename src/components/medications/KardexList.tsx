import React, { useEffect, useState } from 'react';
import { FieldHelp } from '../help/FieldHelp';
import { EnrichedMedicationLog } from '../../hooks/useDaySummary';
import {
  Medication,
  MedicationAuthorizationStatus,
  PatientPathology,
} from '../../types/caresync';

interface KardexListProps {
  patientId: string;
  patientName: string;
  pathologies: PatientPathology[];
  medications: Medication[];
  todayLogs: EnrichedMedicationLog[];
  canManageConfig: boolean;
  canRecordCare: boolean;
  onCreateMedication: (payload: Omit<Medication, 'id' | 'created_at' | 'updated_at'>) => Promise<void>;
  onGenerateTodayDoses: (medication: Medication) => Promise<void>;
  onMarkDose: (log: EnrichedMedicationLog, status: 'administered' | 'skipped') => Promise<void>;
}

const AUTH_STATUS_OPTIONS: { value: MedicationAuthorizationStatus; label: string }[] = [
  { value: 'no_requiere', label: 'No requiere autorización' },
  { value: 'pendiente_solicitud', label: 'Pendiente de solicitar' },
  { value: 'en_tramite', label: 'En trámite EPS / farmacia' },
  { value: 'aprobada', label: 'Aprobada / vigente' },
  { value: 'vencida', label: 'Vencida' },
];

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const KardexList: React.FC<KardexListProps> = ({
  patientId,
  patientName,
  pathologies,
  medications,
  todayLogs,
  canManageConfig,
  canRecordCare,
  onCreateMedication,
  onGenerateTodayDoses,
  onMarkDose,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [medicationName, setMedicationName] = useState('');
  const [dosage, setDosage] = useState('');
  const [route, setRoute] = useState('Oral');
  const [pathologyId, setPathologyId] = useState('');
  const [frequencyHours, setFrequencyHours] = useState<string>('12');
  const [scheduleTimesText, setScheduleTimesText] = useState('08:00, 20:00');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState('');
  const [stockQuantity, setStockQuantity] = useState<string>('30');
  const [stockUnit, setStockUnit] = useState('tabletas');
  const [lowStockThreshold, setLowStockThreshold] = useState<string>('6');
  const [expirationDate, setExpirationDate] = useState('');
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [requiresAlertControl, setRequiresAlertControl] = useState(true);
  const [authStatus, setAuthStatus] = useState<MedicationAuthorizationStatus>('no_requiere');
  const [renewalAlertDate, setRenewalAlertDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setShowForm(false);
    setMedicationName('');
    setDosage('');
    setRoute('Oral');
    setPathologyId('');
    setFrequencyHours('12');
    setScheduleTimesText('08:00, 20:00');
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate('');
    setStockQuantity('30');
    setStockUnit('tabletas');
    setLowStockThreshold('6');
    setExpirationDate('');
    setRequiresAuth(false);
    setRequiresAlertControl(true);
    setAuthStatus('no_requiere');
    setRenewalAlertDate('');
    setFeedback(null);
  }, [patientId]);

  const patientPathologies = pathologies.filter((p) => p.patient_id === patientId);

  const pathologyMap = new Map<string, PatientPathology>();
  for (const p of patientPathologies) pathologyMap.set(p.id, p);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageConfig || !medicationName.trim() || !dosage.trim()) return;

    setSaving(true);
    setFeedback(null);

    const parsedTimes = scheduleTimesText
      .split(',')
      .map((t) => t.trim())
      .filter((t) => /^\d{2}:\d{2}$/.test(t));

    try {
      await onCreateMedication({
        patient_id: patientId,
        pathology_id: pathologyId || null,
        pharmacy_provider_id: null,
        medication_name: medicationName.trim(),
        dosage: dosage.trim(),
        route: route.trim() || 'Oral',
        frequency_hours: frequencyHours ? Number(frequencyHours) : null,
        schedule_times: parsedTimes.length > 0 ? parsedTimes : null,
        start_date: startDate,
        end_date: endDate || null,
        stock_quantity: Number(stockQuantity) || 0,
        stock_unit: stockUnit.trim() || 'unidades',
        low_stock_threshold: Number(lowStockThreshold) || 0,
        expiration_date: expirationDate || null,
        requires_authorization: requiresAuth,
        authorization_status: requiresAuth ? authStatus : 'no_requiere',
        requires_alert_control: requiresAlertControl,
        renewal_alert_date: renewalAlertDate || null,
        is_active: true,
      });

      setMedicationName('');
      setDosage('');
      setPathologyId('');
      setEndDate('');
      setExpirationDate('');
      setRenewalAlertDate('');
      setShowForm(false);
      setFeedback({ type: 'ok', text: 'Medicamento agregado al Kardex.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error guardando medicamento',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Kardex de Medicamentos · {patientName}
          </h2>
          <p className="text-xs text-slate-400">
            Control de dosis por patología, tomas del día, inventario, vencimiento y reposición.
          </p>
        </div>

        {canManageConfig && (
          <button
            type="button"
            onClick={() => setShowForm((prev) => !prev)}
            className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            {showForm ? 'Cerrar formulario' : '+ Nuevo medicamento'}
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Formulario Nuevo Medicamento */}
      {showForm && canManageConfig && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 md:grid-cols-3"
        >
          <div className="md:col-span-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200">
            Nuevo medicamento para: {patientName}
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Medicamento * <FieldHelp fieldKey="medication_name" />
            </label>
			
            <input
              type="text"
              required
              placeholder="Ej. Losartán 50 mg"
              value={medicationName}
              onChange={(e) => setMedicationName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Dosis por toma *</label>
            <input
              type="text"
              required
              placeholder="Ej. 1 tableta, 5 ml, 2 gotas"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Patología asociada</label>
            <select
              value={pathologyId}
              onChange={(e) => setPathologyId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            >
              <option value="">Sin patología específica</option>
              {patientPathologies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
			
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Vía de administración</label>
            <input
              type="text"
              value={route}
              onChange={(e) => setRoute(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              Frecuencia (cada X horas)
            </label>
            <input
              type="number"
              min={1}
              value={frequencyHours}
              onChange={(e) => setFrequencyHours(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Horas del día (HH:MM) <FieldHelp fieldKey="medication_schedule_times" />
            </label>
            <input
              type="text"
              placeholder="08:00, 20:00"
              value={scheduleTimesText}
              onChange={(e) => setScheduleTimesText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Fecha inicio *</label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Fecha fin (si aplica)</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Vencimiento del lote <FieldHelp fieldKey="medication_expiration_date" />
            </label>
            <input
              type="date"
              value={expirationDate}
              onChange={(e) => setExpirationDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Inventario actual <FieldHelp fieldKey="medication_stock_threshold" />
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={stockQuantity}
              onChange={(e) => setStockQuantity(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Unidad de inventario</label>
            <input
              type="text"
              value={stockUnit}
              onChange={(e) => setStockUnit(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              Alerta stock bajo (umbral)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="flex items-center gap-2 pt-5">
            <input
              id="med-req-auth"
              type="checkbox"
              checked={requiresAuth}
              onChange={(e) => setRequiresAuth(e.target.checked)}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800"
            />
            <label htmlFor="med-req-auth" className="text-xs font-medium text-slate-200">
              Requiere autorización / renovación EPS
            </label>
          </div>

          <div className="flex items-center gap-2 pt-5">
            <input
              id="med-req-alert"
              type="checkbox"
              checked={requiresAlertControl}
              onChange={(e) => setRequiresAlertControl(e.target.checked)}
              className="h-4 w-4 rounded border-slate-600 bg-slate-800"
            />
            <label htmlFor="med-req-alert" className="text-xs font-medium text-slate-200">
              Activar alertas de control / escalamiento (Push)
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Estado autorización</label>
            <select
              disabled={!requiresAuth}
              value={authStatus}
              onChange={(e) => setAuthStatus(e.target.value as MedicationAuthorizationStatus)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-50"
            >
              {AUTH_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Fecha alerta renovación <FieldHelp fieldKey="renewal_alert_date" />
            </label>
            <input
              type="date"
              value={renewalAlertDate}
              onChange={(e) => setRenewalAlertDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Guardar en Kardex'}
            </button>
          </div>
        </form>
      )}

      {/* Listado de Medicamentos */}
      {medications.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          No hay medicamentos activos registrados para {patientName}.
        </div>
      ) : (
        <div className="space-y-4">
          {medications.map((med) => {
            const path = med.pathology_id ? pathologyMap.get(med.pathology_id) : null;
            const medLogsToday = todayLogs.filter((l) => l.medication_id === med.id);
            const isLowStock = med.stock_quantity <= med.low_stock_threshold;

            return (
              <div
                key={med.id}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-white">{med.medication_name}</h3>
                      <span className="rounded-lg bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                        {med.dosage} · {med.route}
                      </span>
                      {path && (
                        <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-xs text-slate-200">
                          Patología: {path.name}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span className={isLowStock ? 'font-semibold text-rose-300' : ''}>
                        Stock: {med.stock_quantity} {med.stock_unit} (alerta ≤{' '}
                        {med.low_stock_threshold})
                      </span>
                      {med.schedule_times && med.schedule_times.length > 0 && (
                        <span>Horarios: {med.schedule_times.join(', ')}</span>
                      )}
                      {med.expiration_date && <span>Vence: {med.expiration_date}</span>}
                      {med.renewal_alert_date && (
                        <span>Pedir renovación: {med.renewal_alert_date}</span>
                      )}
                      {med.requires_authorization && (
                        <span className="text-amber-300">
                          Autorización: {med.authorization_status}
                        </span>
                      )}
                      {med.requires_alert_control && (
                        <span className="text-sky-300">Alertas Push: ON</span>
                      )}
                    </div>
                  </div>

                  {canRecordCare && med.schedule_times && med.schedule_times.length > 0 && (
                    <button
                      type="button"
                      disabled={busyKey === `gen-${med.id}`}
                      onClick={async () => {
                        setBusyKey(`gen-${med.id}`);
                        try {
                          await onGenerateTodayDoses(med);
                        } finally {
                          setBusyKey(null);
                        }
                      }}
                      className="rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 disabled:opacity-50"
                    >
                      {busyKey === `gen-${med.id}`
                        ? 'Generando...'
                        : '+ Programar tomas de hoy'}
                    </button>
                  )}
                </div>

                {/* Tomas de hoy para este medicamento */}
                {medLogsToday.length > 0 && (
                  <div className="mt-4 space-y-2 border-t border-slate-800 pt-3">
                    {medLogsToday.map((log) => (
                      <div
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-800/60 px-3.5 py-2.5 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white">
                            {formatTime(log.scheduled_for)}
                          </span>
                          <span className="text-slate-300">
                            {log.status === 'pending' && 'Pendiente'}
                            {log.status === 'administered' &&
                              `Administrada ${
                                log.administered_at ? formatTime(log.administered_at) : ''
                              } ${log.administered_by_name ? `· ${log.administered_by_name}` : ''}`}
                            {log.status === 'skipped' && 'Omitida'}
                            {log.status === 'missed' && 'No administrada'}
                          </span>
                        </div>

                        {canRecordCare && log.status === 'pending' && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyKey === log.id}
                              onClick={async () => {
                                setBusyKey(log.id);
                                try {
                                  await onMarkDose(log, 'administered');
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                            >
                              ✓ Tomada
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === log.id}
                              onClick={async () => {
                                setBusyKey(log.id);
                                try {
                                  await onMarkDose(log, 'skipped');
                                } finally {
                                  setBusyKey(null);
                                }
                              }}
                              className="rounded-lg border border-slate-600 px-2.5 py-1.5 text-slate-300 hover:bg-slate-700"
                            >
                              Omitir
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};