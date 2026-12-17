import React, { useEffect, useState } from 'react';
import { FieldHelp } from '../help/FieldHelp';
import {
  AppointmentAndAuthorization,
  AppointmentAuthorizationStatus,
  AppointmentEventType,
  AppointmentModality,
  AppointmentStatus,
  PatientPathology,
  ProviderType,
  ServiceProvider,
} from '../../types/caresync';

interface AppointmentsBoardProps {
  patientId: string;
  patientName: string;
  pathologies: PatientPathology[];
  providers: ServiceProvider[];
  appointments: AppointmentAndAuthorization[];
  canManageConfig: boolean;
  canRecordCare: boolean;
  onCreateProvider: (
    payload: Omit<ServiceProvider, 'id' | 'created_at' | 'updated_at'>
  ) => Promise<void>;
  onCreateAppointment: (
    payload: Omit<AppointmentAndAuthorization, 'id' | 'created_at' | 'updated_at'>
  ) => Promise<void>;
  onUpdateAppointmentStatus: (id: string, status: AppointmentStatus) => Promise<void>;
  householdId: string;
}

const EVENT_TYPE_OPTIONS: { value: AppointmentEventType; label: string }[] = [
  { value: 'cita_medica', label: 'Cita médica' },
  { value: 'examen_laboratorio', label: 'Examen de laboratorio' },
  { value: 'procedimiento', label: 'Procedimiento' },
  { value: 'terapia', label: 'Terapia' },
  { value: 'autorizacion', label: 'Trámite de autorización' },
];

const MODALITY_OPTIONS: { value: AppointmentModality; label: string }[] = [
  { value: 'presencial', label: 'Presencial (IPS / Clínica)' },
  { value: 'ambulatoria', label: 'Ambulatoria (Centro de salud)' },
  { value: 'domiciliaria', label: 'Domiciliaria (En casa)' },
  { value: 'telemedicina', label: 'Telemedicina (Virtual)' },
];

const AUTH_STATUS_OPTIONS: { value: AppointmentAuthorizationStatus; label: string }[] = [
  { value: 'pendiente', label: 'Pendiente' },
  { value: 'en_tramite', label: 'En trámite' },
  { value: 'aprobada', label: 'Aprobada' },
  { value: 'no_requiere', label: 'No requiere' },
  { value: 'rechazada', label: 'Rechazada' },
  { value: 'vencida', label: 'Vencida' },
];

const APPOINTMENT_STATUS_OPTIONS: { value: AppointmentStatus; label: string }[] = [
  { value: 'programada', label: 'Programada' },
  { value: 'confirmada', label: 'Confirmada' },
  { value: 'realizada', label: 'Realizada' },
  { value: 'reprogramada', label: 'Reprogramada' },
  { value: 'cancelada', label: 'Cancelada' },
];

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-CO', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toLocalInputValue(date = new Date()): string {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export const AppointmentsBoard: React.FC<AppointmentsBoardProps> = ({
  patientId,
  patientName,
  pathologies,
  providers,
  appointments,
  canManageConfig,
  canRecordCare,
  onCreateProvider,
  onCreateAppointment,
  onUpdateAppointmentStatus,
  householdId,
}) => {
  const [showApptForm, setShowApptForm] = useState(false);
  const [showProviderForm, setShowProviderForm] = useState(false);

  // Estado cita / autorización
  const [eventType, setEventType] = useState<AppointmentEventType>('cita_medica');
  const [modality, setModality] = useState<AppointmentModality>('presencial');
  const [title, setTitle] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => toLocalInputValue());
  const [pathologyId, setPathologyId] = useState('');
  const [providerId, setProviderId] = useState('');
  const [authCode, setAuthCode] = useState('');
  const [authStatus, setAuthStatus] = useState<AppointmentAuthorizationStatus>('pendiente');
  const [authDueDate, setAuthDueDate] = useState('');
  const [prepInstructions, setPrepInstructions] = useState('');
  const [prepReminderAt, setPrepReminderAt] = useState('');
  const [notes, setNotes] = useState('');
  const [savingAppt, setSavingAppt] = useState(false);

  // Estado entidad prestadora (IPS / Lab / Especialista)
  const [providerName, setProviderName] = useState('');
  const [providerType, setProviderType] = useState<ProviderType>('eps_ips');
  const [providerSpecialty, setProviderSpecialty] = useState('');
  const [providerAddress, setProviderAddress] = useState('');
  const [providerPhone, setProviderPhone] = useState('');
  const [savingProvider, setSavingProvider] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setShowApptForm(false);
    setShowProviderForm(false);
    setEventType('cita_medica');
    setModality('presencial');
    setTitle('');
    setScheduledAt(toLocalInputValue());
    setPathologyId('');
    setProviderId('');
    setAuthCode('');
    setAuthStatus('pendiente');
    setAuthDueDate('');
    setPrepInstructions('');
    setPrepReminderAt('');
    setNotes('');
    setFeedback(null);
  }, [patientId]);

  const patientPathologies = pathologies.filter((pa) => pa.patient_id === patientId);

  const providerMap = new Map<string, ServiceProvider>();
  for (const pr of providers) providerMap.set(pr.id, pr);

  const pathologyMap = new Map<string, PatientPathology>();
  for (const pa of patientPathologies) pathologyMap.set(pa.id, pa);

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageConfig || !providerName.trim()) return;
    setSavingProvider(true);
    setFeedback(null);
    try {
      await onCreateProvider({
        household_id: householdId,
        name: providerName.trim(),
        provider_type: providerType,
        specialty: providerSpecialty.trim() || null,
        address: providerAddress.trim() || null,
        city: null,
        phone: providerPhone.trim() || null,
        notes: null,
      });
      setProviderName('');
      setProviderSpecialty('');
      setProviderAddress('');
      setProviderPhone('');
      setShowProviderForm(false);
      setFeedback({ type: 'ok', text: 'Entidad prestadora / ubicación guardada.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error guardando entidad',
      });
    } finally {
      setSavingProvider(false);
    }
  };

  const handleSaveAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageConfig || !title.trim() || !scheduledAt) return;
    // provider_id es opcional para domiciliaria/telemedicina
    const requiresProvider = modality === 'presencial' || modality === 'ambulatoria';
    if (requiresProvider && !providerId) {
      setFeedback({ type: 'err', text: 'Selecciona una IPS / entidad para citas presenciales o ambulatorias.' });
      setSavingAppt(false);
      return;
    }
    setSavingAppt(true);
    setFeedback(null);
    try {
      await onCreateAppointment({
        patient_id: patientId,
        pathology_id: pathologyId || null,
        provider_id: providerId || null,
        event_type: eventType,
        modality,
        title: title.trim(),
        scheduled_at: new Date(scheduledAt).toISOString(),
        authorization_code: authCode.trim() || null,
        authorization_status: authStatus,
        authorization_due_date: authDueDate || null,
        dietary_or_prep_instructions: prepInstructions.trim() || null,
        prep_reminder_at: prepReminderAt ? new Date(prepReminderAt).toISOString() : null,
        status: 'programada',
        notes: notes.trim() || null,
      });

      setTitle('');
      setAuthCode('');
      setAuthDueDate('');
      setPrepInstructions('');
      setPrepReminderAt('');
      setNotes('');
      setShowApptForm(false);
      setFeedback({ type: 'ok', text: 'Cita / autorización registrada.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error guardando cita',
      });
    } finally {
      setSavingAppt(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Citas, Autorizaciones y Preparación · {patientName}
          </h2>
          <p className="text-xs text-slate-400">
            Control de fechas, vigencia de autorizaciones, ubicación de IPS y preparación previa.
          </p>
        </div>

        {canManageConfig && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowProviderForm((prev) => !prev)}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              {showProviderForm ? 'Cerrar IPS/Entidad' : '+ IPS / Ubicación'}
            </button>
            <button
              type="button"
              onClick={() => setShowApptForm((prev) => !prev)}
              className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
            >
              {showApptForm ? 'Cerrar cita' : '+ Nueva cita / autorización'}
            </button>
          </div>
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

      {/* Formulario Entidad Prestadora con Dirección */}
      {showProviderForm && canManageConfig && (
        <form
          onSubmit={handleSaveProvider}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 md:grid-cols-3"
        >
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-200">
              Nombre IPS, clínica, laboratorio o especialista *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Clínica Las Américas / Dra. Juliana Restrepo"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Tipo de entidad</label>
            <select
              value={providerType}
              onChange={(e) => setProviderType(e.target.value as ProviderType)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            >
              <option value="eps_ips">IPS / Clínica</option>
              <option value="lab">Laboratorio clínico</option>
              <option value="specialist">Especialista</option>
              <option value="pharmacy">Farmacia / Dispensario</option>
              <option value="other">Otro</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-200">
              Dirección exacta para ubicación
            </label>
            <input
              type="text"
              placeholder="Ej. Diagonal 75B # 2A-80, Medellín"
              value={providerAddress}
              onChange={(e) => setProviderAddress(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              Especialidad / Teléfono
            </label>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Especialidad"
                value={providerSpecialty}
                onChange={(e) => setProviderSpecialty(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-2 text-sm text-white"
              />
              <input
                type="text"
                placeholder="Teléfono"
                value={providerPhone}
                onChange={(e) => setProviderPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={savingProvider}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingProvider ? 'Guardando...' : 'Guardar entidad'}
            </button>
          </div>
        </form>
      )}

      {/* Formulario Nueva Cita / Autorización */}
      {showApptForm && canManageConfig && (
        <form
          onSubmit={handleSaveAppointment}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 md:grid-cols-3"
        >
          <div className="md:col-span-3 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200">
            Nueva cita / autorización para: {patientName}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Tipo de evento *</label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value as AppointmentEventType)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            >
              {EVENT_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Modalidad *</label>
            <select
              value={modality}
              onChange={(e) => setModality(e.target.value as AppointmentModality)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            >
              {MODALITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              Título / Motivo de cita o examen *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Control cardiología / Perfil lipídico"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              Fecha y hora programada *
            </label>
            <input
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              IPS / Entidad / Especialista <FieldHelp fieldKey="appointment_provider" />
            </label>
            {modality === 'domiciliaria' || modality === 'telemedicina' ? (
              <p className="mt-1 text-xs text-slate-400">
                No requiere entidad para modalidad {modality === 'domiciliaria' ? 'Domiciliaria' : 'Telemedicina'}.
              </p>
            ) : (
              <select
                value={providerId}
                onChange={(e) => setProviderId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
              >
                <option value="">Seleccionar entidad...</option>
                {providers.map((pr) => (
                  <option key={pr.id} value={pr.id}>
                    {pr.name}
                    {pr.address ? ` (${pr.address})` : ''}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Patología asociada</label>
            <select
              value={pathologyId}
              onChange={(e) => setPathologyId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            >
              <option value="">Sin patología específica</option>
              {patientPathologies.map((pa) => (
                <option key={pa.id} value={pa.id}>
                  {pa.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              Estado de autorización
            </label>
            <select
              value={authStatus}
              onChange={(e) =>
                setAuthStatus(e.target.value as AppointmentAuthorizationStatus)
              }
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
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
              Código de autorización <FieldHelp fieldKey="authorization_code_due" />
            </label>
            <input
              type="text"
              placeholder="Ej. AUT-2026-8891"
              value={authCode}
              onChange={(e) => setAuthCode(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              Fecha límite / vencimiento autorización
            </label>
            <input
              type="date"
              value={authDueDate}
              onChange={(e) => setAuthDueDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Recordatorio previo preparación <FieldHelp fieldKey="appointment_prep_reminder" />
            </label>
            <input
              type="datetime-local"
              value={prepReminderAt}
              onChange={(e) => setPrepReminderAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="md:col-span-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Preparación previa o restricción alimentaria{' '}
              <FieldHelp fieldKey="dietary_or_prep_instructions" />
            </label>
            <input
              type="text"
              placeholder="Ej. Ayuno de 10 horas, llevar orden médica, documento y autorización"
              value={prepInstructions}
              onChange={(e) => setPrepInstructions(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-200">Notas adicionales</label>
            <input
              type="text"
              placeholder="Recomendaciones para acompañante o traslado"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={savingAppt}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingAppt ? 'Guardando...' : 'Guardar cita / autorización'}
            </button>
          </div>
        </form>
      )}

      {/* Listado de Citas y Autorizaciones */}
      {appointments.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          No hay citas ni autorizaciones registradas para {patientName}.
        </div>
      ) : (
        <div className="space-y-3">
              {appointments.map((appt) => {
            const prov = appt.provider_id ? providerMap.get(appt.provider_id) : null;
            const path = appt.pathology_id ? pathologyMap.get(appt.pathology_id) : null;
            const apptModality = appt.modality || 'presencial';
            const modalityLabel = MODALITY_OPTIONS.find(m => m.value === apptModality)?.label || apptModality;
            const modalityColor = apptModality === 'domiciliaria' ? 'bg-emerald-500/15 text-emerald-300'
              : apptModality === 'telemedicina' ? 'bg-violet-500/15 text-violet-300'
              : apptModality === 'ambulatoria' ? 'bg-amber-500/15 text-amber-300'
              : 'bg-sky-500/15 text-sky-300';

            return (
              <div
                key={appt.id}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                        {formatDateTime(appt.scheduled_at)}
                      </span>
                      <span className={`rounded-lg px-2.5 py-0.5 text-xs font-semibold ${modalityColor}`}>
                        {modalityLabel}
                      </span>
                      <h3 className="text-base font-bold text-white">{appt.title}</h3>
                      {path && (
                        <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-xs text-slate-200">
                          {path.name}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
                      <span>
                        Autorización:{' '}
                        <strong className="text-amber-300">{appt.authorization_status}</strong>
                        {appt.authorization_code ? ` (${appt.authorization_code})` : ''}
                        {appt.authorization_due_date
                          ? ` · Vence: ${appt.authorization_due_date}`
                          : ''}
                      </span>
                      {prov && (
                        <span>
                          Lugar: <strong>{prov.name}</strong>
                          {prov.address ? ` — ${prov.address}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {canRecordCare && (
                    <select
                      value={appt.status}
                      onChange={(e) =>
                        void onUpdateAppointmentStatus(appt.id, e.target.value as AppointmentStatus)
                      }
                      className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      {APPOINTMENT_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {appt.dietary_or_prep_instructions && (
                  <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
                    <strong>Preparación / Restricción:</strong> {appt.dietary_or_prep_instructions}
                    {appt.prep_reminder_at
                      ? ` · Recordatorio: ${formatDateTime(appt.prep_reminder_at)}`
                      : ''}
                  </div>
                )}

                {appt.notes && (
                  <p className="mt-2 text-xs text-slate-400">{appt.notes}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};