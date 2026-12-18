import React, { useEffect, useState } from 'react';
import { FieldHelp } from '../components/help/FieldHelp';
import { PatientWithPathologies } from '../hooks/useHouseholdContext';
import { supabase } from '../lib/supabase';
import { EpsAffiliationType, PathologyStatus, SubscriptionPlanCode } from '../types/caresync';
import { SubscriptionSummary } from '../lib/subscription';
import { SubscriptionPanel } from '../components/subscription/SubscriptionPanel';

interface PatientProfilePageProps {
  userId: string | null;
  selectedHouseholdId: string | null;
  selectedPatient: PatientWithPathologies | null;
  canManageConfig: boolean;
  onRefreshAll: () => Promise<void>;
  onRefreshPatients: () => Promise<void>;
  forceNewPatient?: boolean;
  onClearForceNewPatient?: () => void;
  subscriptionSummary?: SubscriptionSummary | null;
  subscriptionLoading?: boolean;
  canAddPatient?: boolean;
  isSubscriptionBlocked?: boolean;
  onRefreshSubscription?: () => Promise<void>;
  onReportPayment?: (payload: {
    plan_code: SubscriptionPlanCode;
    amount_cop: number;
    payment_method?: string;
    payment_reference?: string;
    proof_url?: string;
    notes?: string;
  }) => Promise<unknown>;
}

export const PatientProfilePage: React.FC<PatientProfilePageProps> = ({
  userId,
  selectedHouseholdId,
  selectedPatient,
  canManageConfig,
  onRefreshAll,
  onRefreshPatients,
  forceNewPatient = false,
  onClearForceNewPatient,
  subscriptionSummary = null,
  subscriptionLoading = false,
  canAddPatient = true,
  isSubscriptionBlocked = false,
  onRefreshSubscription,
  onReportPayment,
}) => {
  // Estado para crear un nuevo hogar si el usuario aún no tiene ninguno
  const [householdName, setHouseholdName] = useState('');
  const [creatingHousehold, setCreatingHousehold] = useState(false);

  // Estado del formulario de paciente (nuevo o edición)
  const [isNewPatientMode, setIsNewPatientMode] = useState<boolean>(!selectedPatient);
  const [fullName, setFullName] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [documentType, setDocumentType] = useState('CC');
  const [documentNumber, setDocumentNumber] = useState('');
  const [bloodType, setBloodType] = useState('');
  const [epsName, setEpsName] = useState('');
  const [epsAffiliationType, setEpsAffiliationType] =
    useState<EpsAffiliationType>('cotizante');
  const [cotizanteName, setCotizanteName] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [allergies, setAllergies] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');
  const [savingPatient, setSavingPatient] = useState(false);

  // Estado para agregar patología al paciente seleccionado
  const [pathologyName, setPathologyName] = useState('');
  const [pathologyStatus, setPathologyStatus] = useState<PathologyStatus>('activa');
  const [diagnosedAt, setDiagnosedAt] = useState('');
  const [pathologyNotes, setPathologyNotes] = useState('');
  const [savingPathology, setSavingPathology] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (forceNewPatient) {
      setIsNewPatientMode(true);
    } else if (selectedPatient) {
      setIsNewPatientMode(false);
    } else {
      setIsNewPatientMode(true);
    }
  }, [forceNewPatient, selectedPatient]);

  useEffect(() => {
    setPathologyName('');
    setPathologyStatus('activa');
    setDiagnosedAt('');
    setPathologyNotes('');
    setFeedback(null);
  }, [selectedPatient?.id]);

  useEffect(() => {
    if (!selectedPatient || isNewPatientMode) {
      setFullName('');
      setBirthDate('');
      setDocumentType('CC');
      setDocumentNumber('');
      setBloodType('');
      setEpsName('');
      setEpsAffiliationType('cotizante');
      setCotizanteName('');
      setEmail('');
      setWhatsapp('');
      setAllergies('');
      setGeneralNotes('');
      return;
    }

    setFullName(selectedPatient.full_name);
    setBirthDate(selectedPatient.birth_date);
    setDocumentType(selectedPatient.document_type ?? 'CC');
    setDocumentNumber(selectedPatient.document_number ?? '');
    setBloodType(selectedPatient.blood_type ?? '');
    setEpsName(selectedPatient.eps_name);
    setEpsAffiliationType(selectedPatient.eps_affiliation_type);
    setCotizanteName(selectedPatient.cotizante_name ?? '');
    setEmail(selectedPatient.email ?? '');
    setWhatsapp(selectedPatient.whatsapp ?? '');
    setAllergies(selectedPatient.allergies ?? '');
	setGeneralNotes(selectedPatient.general_notes ?? '');
  }, [selectedPatient, isNewPatientMode]);

  const handleCreateHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !householdName.trim()) return;

    setCreatingHousehold(true);
    setFeedback(null);

    try {
      const { data: createdHouseholdId, error: rpcError } = await supabase.rpc(
        'create_household_with_admin',
        {
          p_household_name: householdName.trim(),
          p_full_name: null,
        }
      );

      if (rpcError) throw new Error(rpcError.message);
      if (!createdHouseholdId) {
        throw new Error('No se recibió el identificador del hogar creado.');
      }

      setHouseholdName('');
      setFeedback({
        type: 'ok',
        text: 'Hogar creado correctamente. Ahora registra tu primer paciente.',
      });
      await onRefreshAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error creando el hogar',
      });
    } finally {
      setCreatingHousehold(false);
    }
  };

  const handleSavePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHouseholdId || !canManageConfig || isSubscriptionBlocked) return;

    const creatingNew = isNewPatientMode || !selectedPatient;
    if (creatingNew && subscriptionSummary && !canAddPatient) {
      setFeedback({
        type: 'err',
        text: `Alcanzaste el cupo de pacientes de tu plan actual. Plan sugerido: ${subscriptionSummary.recommendedPlan.plan_name}.`,
      });
      return;
    }

    setSavingPatient(true);
    setFeedback(null);

    const payload = {
      household_id: selectedHouseholdId,
      full_name: fullName.trim(),
      birth_date: birthDate,
      document_type: documentType.trim() || null,
      document_number: documentNumber.trim() || null,
      blood_type: bloodType.trim() || null,
      eps_name: epsName.trim(),
      eps_affiliation_type: epsAffiliationType,
      cotizante_name:
        epsAffiliationType === 'beneficiario' ? cotizanteName.trim() || null : null,
      email: email.trim().toLowerCase() || null,
      whatsapp: whatsapp.trim() || null,
      allergies: allergies.trim() || null,
      general_notes: generalNotes.trim() || null,
      is_active: true,
    };

    try {
      if (isNewPatientMode || !selectedPatient) {
        const { error } = await supabase.from('patients').insert(payload);
        if (error) throw new Error(error.message);
        setFeedback({ type: 'ok', text: 'Paciente registrado correctamente.' });
      } else {
        const { error } = await supabase
          .from('patients')
          .update(payload)
          .eq('id', selectedPatient.id);
        if (error) throw new Error(error.message);
        setFeedback({ type: 'ok', text: 'Ficha del paciente actualizada.' });
      }

      const wasNewPatient = isNewPatientMode || !selectedPatient;
      onClearForceNewPatient?.();
      setIsNewPatientMode(false);
      await onRefreshPatients();

      if (wasNewPatient) {
        setFeedback({
          type: 'ok',
          text: 'Paciente guardado. Ahora agrega al menos un diagnóstico, patología o evento clínico desencadenante (enfermedad, accidente o cirugía) para activar su plan de cuidado.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error guardando el paciente',
      });
    } finally {
      setSavingPatient(false);
    }
  };

  const handleAddPathology = async (e: React.FormEvent) => {
    e.preventDefault();
    const activePatientId = selectedPatient?.id;
    if (!activePatientId || !canManageConfig || !pathologyName.trim()) return;

    setSavingPathology(true);
    setFeedback(null);

    try {
      const { error } = await supabase.from('patient_pathologies').insert({
        patient_id: activePatientId,
        name: pathologyName.trim(),
        status: pathologyStatus,
        diagnosed_date: diagnosedAt || null,
        notes: pathologyNotes.trim() || null,
      });

      if (error) throw new Error(error.message);

      setPathologyName('');
      setPathologyStatus('activa');
      setDiagnosedAt('');
      setPathologyNotes('');
      setFeedback({
        type: 'ok',
        text: `Patología vinculada a ${selectedPatient.full_name}.`,
      });
      await onRefreshPatients();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error agregando la patología',
      });
    } finally {
      setSavingPathology(false);
    }
  };

  if (!selectedHouseholdId) {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
        <div>
          <h2 className="text-lg font-bold text-white">Crear tu primer Hogar</h2>
          <p className="text-xs text-slate-400">
            Un hogar agrupa a los pacientes, cuidadores y familiares que comparten el cuidado.
          </p>
        </div>

        <form onSubmit={handleCreateHousehold} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-200">
              Nombre del hogar *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Hogar Familia Arango"
              value={householdName}
              onChange={(e) => setHouseholdName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={creatingHousehold}
            className="min-h-[44px] w-full rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
          >
            {creatingHousehold ? 'Creando hogar...' : 'Crear hogar'}
          </button>
        </form>
      </div>
    );
  }

  const patientPathologies = selectedPatient
    ? (selectedPatient.pathologies ?? []).filter(
        (path) => path.patient_id === selectedPatient.id
      )
    : [];

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Formulario principal de Paciente */}
      <form
        onSubmit={handleSavePatient}
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              {isNewPatientMode || !selectedPatient
                ? 'Registrar Nuevo Paciente en el Hogar'
                : `Ficha de ${selectedPatient.full_name}`}
            </h2>
            <p className="text-xs text-slate-400">
              Identidad, tipo de sangre, EPS y vinculación individual por enfermo.
            </p>
          </div>

          {selectedPatient && canManageConfig && (
            <button
              type="button"
              disabled={!isNewPatientMode && (!canAddPatient || isSubscriptionBlocked)}
              onClick={() => {
                onClearForceNewPatient?.();
                setIsNewPatientMode((prev) => !prev);
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-sky-300 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isNewPatientMode ? 'Ver ficha actual' : '+ Nuevo paciente'}
            </button>
          )}
        </div>

        <div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
            Nombre completo * <FieldHelp fieldKey="patient_full_name" />
          </label>
          <input
            type="text"
            required
            disabled={!canManageConfig}
            placeholder="Ej. Luis Carlos Arango Martínez"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Fecha de nacimiento * <FieldHelp fieldKey="patient_birth_date" />
            </label>
            <input
              type="date"
              required
              disabled={!canManageConfig}
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Tipo de sangre (RH) <FieldHelp fieldKey="patient_blood_type" />
            </label>
            <select
              disabled={!canManageConfig}
              value={bloodType}
              onChange={(e) => setBloodType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            >
              <option value="">Seleccionar...</option>
              <option value="O+">O+</option>
              <option value="O-">O-</option>
              <option value="A+">A+</option>
              <option value="A-">A-</option>
              <option value="B+">B+</option>
              <option value="B-">B-</option>
              <option value="AB+">AB+</option>
              <option value="AB-">AB-</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-200">Tipo Doc.</label>
            <select
              disabled={!canManageConfig}
              value={documentType}
              onChange={(e) => setDocumentType(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-2 text-sm text-white disabled:opacity-60"
            >
              <option value="CC">CC</option>
              <option value="TI">TI</option>
              <option value="RC">RC</option>
              <option value="CE">CE</option>
              <option value="PPT">PPT</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Número de documento <FieldHelp fieldKey="patient_document_number" />
            </label>
            <input
              type="text"
              disabled={!canManageConfig}
              placeholder="Ej. 3854770"
              value={documentNumber}
              onChange={(e) => setDocumentNumber(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              EPS del paciente * <FieldHelp fieldKey="patient_eps_name" />
            </label>
            <input
              type="text"
              required
              disabled={!canManageConfig}
              placeholder="Ej. EPS Sura, Sanitas, Nueva EPS"
              value={epsName}
              onChange={(e) => setEpsName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Tipo de vinculación EPS * <FieldHelp fieldKey="patient_eps_affiliation_type" />
            </label>
            <select
              disabled={!canManageConfig}
              value={epsAffiliationType}
              onChange={(e) =>
                setEpsAffiliationType(e.target.value as EpsAffiliationType)
              }
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            >
              <option value="cotizante">Cotizante</option>
              <option value="beneficiario">Beneficiario</option>
            </select>
          </div>
        </div>

        {epsAffiliationType === 'beneficiario' && (
          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Nombre del cotizante titular <FieldHelp fieldKey="patient_cotizante_name" />
            </label>
            <input
              type="text"
              disabled={!canManageConfig}
              placeholder="Nombre de quien figura como cotizante en la EPS"
              value={cotizanteName}
              onChange={(e) => setCotizanteName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-200">
              Correo electrónico (opcional)
            </label>
            <input
              type="email"
              disabled={!canManageConfig}
              placeholder="Ej. paciente@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              WhatsApp (opcional)
            </label>
            <input
              type="tel"
              disabled={!canManageConfig}
              placeholder="Ej. +573001234567"
              value={whatsapp}
              onChange={(e) => setWhatsapp(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
            Alergias conocidas <FieldHelp fieldKey="patient_allergies" />
          </label>
          <input
            type="text"
            disabled={!canManageConfig}
            placeholder="Ej. Penicilina, Dipirona, Ninguna conocida"
            value={allergies}
            onChange={(e) => setAllergies(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-200">
            Notas generales de cuidado
          </label>
          <textarea
            rows={2}
            disabled={!canManageConfig}
            placeholder="Indicaciones clave de movilidad, comunicación o preferencias del paciente"
            value={generalNotes}
            onChange={(e) => setGeneralNotes(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white disabled:opacity-60"
          />
        </div>

        {canManageConfig && (
          <button
            type="submit"
            disabled={savingPatient || isSubscriptionBlocked}
            className="min-h-[44px] w-full rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
          >
            {savingPatient ? 'Guardando...' : 'Guardar paciente'}
          </button>
        )}
      </form>

      {onReportPayment && (
        <SubscriptionPanel
          summary={subscriptionSummary}
          loading={subscriptionLoading}
          canManageConfig={canManageConfig}
          onReportPayment={onReportPayment}
          onRefresh={onRefreshSubscription ?? (async () => {})}
        />
      )}

      {/* Diagnósticos, patologías o eventos desencadenantes vinculados al paciente */}
      {selectedPatient && !isNewPatientMode && (
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div>
            <h3 className="text-sm font-bold text-white">
              Diagnósticos y eventos desencadenantes de {selectedPatient.full_name} (
              {patientPathologies.length})
            </h3>
            <p className="text-xs text-slate-400">
              Registra patologías, enfermedades o accidentes/eventos clínicos (ej. caída,
              fractura, posoperatorio) de los que dependen medicamentos, citas y controles.
            </p>
          </div>

          {patientPathologies.length === 0 && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              Paso obligatorio: agrega al menos una patología o evento desencadenante antes de
              continuar a Hoy, Kardex o Citas.
            </div>
          )}

          {patientPathologies.length > 0 && (
            <div className="space-y-2">
              {patientPathologies.map((path) => (
                <div
                  key={path.id}
                  className="rounded-xl border border-slate-800 bg-slate-800/60 p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white">{path.name}</span>
                    <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-300">
                      {path.status}
                    </span>
                  </div>
                  {path.diagnosed_date && (
                    <p className="mt-1 text-slate-400">Diagnóstico: {path.diagnosed_date}</p>
                  )}
                  {path.notes && <p className="mt-1 text-slate-300">{path.notes}</p>}
                </div>
              ))}
            </div>
          )}

          {canManageConfig && (
            <form onSubmit={handleAddPathology} className="space-y-3 border-t border-slate-800 pt-4">
              <div>
                <p className="mb-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
                  Nueva patología para: {selectedPatient.full_name}
                </p>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
                  Nueva patología * <FieldHelp fieldKey="pathology_name" />
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Hipertensión, Diabetes tipo 2, Caída con fractura de cadera"
                  value={pathologyName}
                  onChange={(e) => setPathologyName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-200">Estado</label>
                  <select
                    value={pathologyStatus}
                    onChange={(e) => setPathologyStatus(e.target.value as PathologyStatus)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                  >
                    <option value="cronica">Crónica</option>
                    <option value="activa">Activa</option>
                    <option value="en_control">En control</option>
                    <option value="resuelta">Resuelta</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-200">
                    Fecha diagnóstico
                  </label>
                  <input
                    type="date"
                    value={diagnosedAt}
                    onChange={(e) => setDiagnosedAt(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <input
                type="text"
                placeholder="Notas o recomendaciones médicas (opcional)"
                value={pathologyNotes}
                onChange={(e) => setPathologyNotes(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
              />

              <button
                type="submit"
                disabled={savingPathology}
                className="w-full rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {savingPathology ? 'Guardando...' : '+ Agregar patología'}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
};