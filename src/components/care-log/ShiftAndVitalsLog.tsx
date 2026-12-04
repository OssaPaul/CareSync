import React, { useMemo, useState } from 'react';
import { FieldHelp } from '../help/FieldHelp';
import { CareLogEntryType, CareShiftAndLog } from '../../types/caresync';

interface ShiftAndVitalsLogProps {
  patientId: string;
  patientName: string;
  householdId: string;
  userId: string | null;
  entries: CareShiftAndLog[];
  memberNameMap: Record<string, string>;
  canRecordCare: boolean;
  onCreateEntry: (
    payload: Omit<CareShiftAndLog, 'id' | 'created_at'>
  ) => Promise<void>;
}

const ENTRY_TYPE_OPTIONS: { value: CareLogEntryType; label: string }[] = [
  { value: 'vital_signs', label: 'Signos vitales' },
  { value: 'feeding_nutrition', label: 'Alimentación / nutrición' },
  { value: 'incident_note', label: 'Novedad / incidente' },
  { value: 'shift_start', label: 'Inicio de turno' },
  { value: 'shift_end', label: 'Fin / entrega de turno' },
  { value: 'daily_summary', label: 'Resumen del día' },
];

function getTodayDateString(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toLocalDateTimeInput(date = new Date()): string {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-CO', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ShiftAndVitalsLog: React.FC<ShiftAndVitalsLogProps> = ({
  patientId,
  patientName,
  householdId,
  userId,
  entries,
  memberNameMap,
  canRecordCare,
  onCreateEntry,
}) => {
  const [filterDate, setFilterDate] = useState<string>(() => getTodayDateString());
  const [filterType, setFilterType] = useState<string>('all');

  const [entryType, setEntryType] = useState<CareLogEntryType>('vital_signs');
  const [occurredAt, setOccurredAt] = useState<string>(() => toLocalDateTimeInput());
  const [systolicBp, setSystolicBp] = useState<string>('');
  const [diastolicBp, setDiastolicBp] = useState<string>('');
  const [heartRate, setHeartRate] = useState<string>('');
  const [oxygenSat, setOxygenSat] = useState<string>('');
  const [glucose, setGlucose] = useState<string>('');
  const [temperature, setTemperature] = useState<string>('');
  const [weightKg, setWeightKg] = useState<string>('');
  const [feedingNotes, setFeedingNotes] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [requiresUrgent, setRequiresUrgent] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const filteredEntries = useMemo(() => {
    return entries.filter((item) => {
      const matchesDate = !filterDate || item.event_date === filterDate;
      const matchesType = filterType === 'all' || item.entry_type === filterType;
      return matchesDate && matchesType;
    });
  }, [entries, filterDate, filterType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canRecordCare || !description.trim()) return;

    setSaving(true);
    setFeedback(null);

    try {
      let memberId: string | null = null;
      if (userId) {
        const { supabase } = await import('../../lib/supabase');
        const { data: memberRow } = await supabase
          .from('household_members')
          .select('id')
          .eq('household_id', householdId)
          .eq('user_id', userId)
          .maybeSingle();
        memberId = memberRow?.id ?? null;
      }

      const occurredDateObj = occurredAt ? new Date(occurredAt) : new Date();
      const yyyy = occurredDateObj.getFullYear();
      const mm = String(occurredDateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(occurredDateObj.getDate()).padStart(2, '0');
      const eventDateStr = `${yyyy}-${mm}-${dd}`;

      await onCreateEntry({
        patient_id: patientId,
        caregiver_member_id: memberId,
        entry_type: entryType,
        event_date: eventDateStr,
        occurred_at: occurredDateObj.toISOString(),
        systolic_bp: systolicBp ? Number(systolicBp) : null,
        diastolic_bp: diastolicBp ? Number(diastolicBp) : null,
        heart_rate: heartRate ? Number(heartRate) : null,
        oxygen_saturation: oxygenSat ? Number(oxygenSat) : null,
        glucose_mg_dl: glucose ? Number(glucose) : null,
        temperature_c: temperature ? Number(temperature) : null,
        weight_kg: weightKg ? Number(weightKg) : null,
        feeding_notes: feedingNotes.trim() || null,
        description: description.trim(),
        requires_urgent_attention: requiresUrgent,
      });

      setSystolicBp('');
      setDiastolicBp('');
      setHeartRate('');
      setOxygenSat('');
      setGlucose('');
      setTemperature('');
      setWeightKg('');
      setFeedingNotes('');
      setDescription('');
      setRequiresUrgent(false);
      setFilterDate(eventDateStr);
      setFeedback({ type: 'ok', text: 'Registro guardado en la bitácora.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error guardando registro',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-white">
          Turnos, Signos Vitales, Alimentación y Bitácora · {patientName}
        </h2>
        <p className="text-xs text-slate-400">
          Registro trazable por fecha y responsable con alertas de atención urgente.
        </p>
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

      {/* Formulario rápido para cuidadores / administradores */}
      {canRecordCare && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-5"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
                Tipo de registro * <FieldHelp fieldKey="care_entry_type" />
              </label>
              <select
                value={entryType}
                onChange={(e) => setEntryType(e.target.value as CareLogEntryType)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
              >
                {ENTRY_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-200">
                Fecha y hora del suceso *
              </label>
              <input
                type="datetime-local"
                required
                value={occurredAt}
                onChange={(e) => setOccurredAt(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="flex items-end pb-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-amber-200">
                <input
                  type="checkbox"
                  checked={requiresUrgent}
                  onChange={(e) => setRequiresUrgent(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-800"
                />
                <span>Marcar atención urgente</span>
                <FieldHelp fieldKey="requires_urgent_attention" />
              </label>
            </div>
          </div>

          {/* Signos vitales opcionales */}
          <div className="rounded-xl border border-slate-800 bg-slate-800/40 p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-sky-300">
              <span>Signos vitales (opcionales según medición)</span>
              <FieldHelp fieldKey="vital_signs_fields" />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
              <div>
                <label className="block text-[11px] text-slate-400">TA Sistólica</label>
                <input
                  type="number"
                  min={50}
                  max={300}
                  placeholder="120"
                  value={systolicBp}
                  onChange={(e) => setSystolicBp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400">TA Diastólica</label>
                <input
                  type="number"
                  min={30}
                  max={200}
                  placeholder="80"
                  value={diastolicBp}
                  onChange={(e) => setDiastolicBp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400">FC (lpm)</label>
                <input
                  type="number"
                  min={20}
                  max={260}
                  placeholder="72"
                  value={heartRate}
                  onChange={(e) => setHeartRate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400">SpO2 (%)</label>
                <input
                  type="number"
                  min={40}
                  max={100}
                  placeholder="96"
                  value={oxygenSat}
                  onChange={(e) => setOxygenSat(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400">Glucometría</label>
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  placeholder="105"
                  value={glucose}
                  onChange={(e) => setGlucose(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400">Temp (°C)</label>
                <input
                  type="number"
                  step="0.1"
                  min={30}
                  max={45}
                  placeholder="36.5"
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400">Peso (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  placeholder="68.0"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
                Alimentación / tolerancia <FieldHelp fieldKey="feeding_nutrition_notes" />
              </label>
              <input
                type="text"
                placeholder="Ej. Comió sopa y fruta, buena hidratación"
                value={feedingNotes}
                onChange={(e) => setFeedingNotes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-200">
                Descripción / novedad del turno *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Inicio de turno diurno; paciente estable y descansado"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Registrar en bitácora'}
            </button>
          </div>
        </form>
      )}

      {/* Filtros por fecha y tipo */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] text-slate-400">Fecha</label>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="mt-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-400">Tipo</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="mt-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white"
            >
              <option value="all">Todos los tipos</option>
              {ENTRY_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filterDate && (
          <button
            type="button"
            onClick={() => setFilterDate('')}
            className="text-xs font-semibold text-sky-400 hover:text-sky-300"
          >
            Ver todas las fechas
          </button>
        )}
      </div>

      {/* Línea de tiempo de registros */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          No hay registros de bitácora para el filtro seleccionado.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEntries.map((item) => {
            const author = item.caregiver_member_id
              ? memberNameMap[item.caregiver_member_id] ?? 'Miembro del hogar'
              : 'Registro del hogar';

            const vitalsParts: string[] = [];
            if (item.systolic_bp !== null && item.diastolic_bp !== null) {
              vitalsParts.push(`TA ${item.systolic_bp}/${item.diastolic_bp} mmHg`);
            }
            if (item.heart_rate !== null) vitalsParts.push(`FC ${item.heart_rate} lpm`);
            if (item.oxygen_saturation !== null)
              vitalsParts.push(`SpO2 ${item.oxygen_saturation}%`);
            if (item.glucose_mg_dl !== null)
              vitalsParts.push(`Glucosa ${item.glucose_mg_dl} mg/dL`);
            if (item.temperature_c !== null) vitalsParts.push(`Temp ${item.temperature_c}°C`);
            if (item.weight_kg !== null) vitalsParts.push(`Peso ${item.weight_kg} kg`);

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 ${
                  item.requires_urgent_attention
                    ? 'border-rose-500/50 bg-rose-950/20'
                    : 'border-slate-800 bg-slate-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-sky-500/15 px-2.5 py-0.5 font-semibold text-sky-300">
                      {item.event_date} · {formatTime(item.occurred_at)}
                    </span>
                    <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 font-medium text-slate-200">
                      {item.entry_type}
                    </span>
                    {item.requires_urgent_attention && (
                      <span className="rounded-lg bg-rose-500/20 px-2.5 py-0.5 font-bold text-rose-300">
                        URGENTE
                      </span>
                    )}
                  </div>

                  <span className="text-slate-400">Por: {author}</span>
                </div>

                <p className="mt-2.5 text-sm font-medium text-white">{item.description}</p>

                {vitalsParts.length > 0 && (
                  <p className="mt-2 rounded-lg bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                    Signos vitales: {vitalsParts.join(' · ')}
                  </p>
                )}

                {item.feeding_notes && (
                  <p className="mt-1.5 text-xs text-slate-300">
                    <strong>Alimentación:</strong> {item.feeding_notes}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};