import React from 'react';
import { Household, PatientWithPathologies } from '../../hooks/useHouseholdContext';

interface PatientSwitcherProps {
  households: Household[];
  selectedHouseholdId: string | null;
  onSelectHousehold: (id: string) => void;
  patients: PatientWithPathologies[];
  selectedPatient: PatientWithPathologies | null;
  onSelectPatient: (id: string) => void;
  onAddPatientClick?: () => void;
  canManageConfig: boolean;
  canManageMembers?: boolean;
  onAddMemberClick?: () => void;
}

function calculateAge(birthDate: string): number {
  const today = new Date();
  const dob = new Date(`${birthDate}T00:00:00`);
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

export const PatientSwitcher: React.FC<PatientSwitcherProps> = ({
  households,
  selectedHouseholdId,
  onSelectHousehold,
  patients,
  selectedPatient,
  onSelectPatient,
  onAddPatientClick,
  canManageConfig,
  canManageMembers = false,
  onAddMemberClick,
}) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Selector de Hogares asociados al usuario */}
        <div className="flex w-full items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Hogares:
          </span>
          {households.length > 0 ? (
            <select
              value={selectedHouseholdId ?? ''}
              onChange={(e) => onSelectHousehold(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm font-semibold text-white focus:border-sky-500 focus:outline-none"
            >
              {households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs font-semibold text-slate-400">Sin hogar asignado</span>
          )}

          {canManageMembers && onAddMemberClick && (
            <button
              type="button"
              onClick={onAddMemberClick}
              className="whitespace-nowrap rounded-xl border border-sky-500/50 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
            >
              + Miembro
            </button>
          )}
        </div>

        {/* Lista desplegable de pacientes existentes del hogar + botón + Paciente */}
        <div className="w-full">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Pacientes del hogar:
          </label>
          <div className="flex items-center gap-2">
            {patients.length > 0 ? (
              <select
                value={selectedPatient?.id ?? patients[0].id}
                onChange={(e) => onSelectPatient(e.target.value)}
                className="flex-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm font-semibold text-white focus:border-sky-500 focus:outline-none"
              >
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.full_name}
                  </option>
                ))}
              </select>
            ) : (
			
              <span className="flex-1 rounded-xl border border-slate-800 bg-slate-800/60 px-3 py-2 text-xs text-slate-400">
                Sin pacientes en este hogar
              </span>
            )}

            {canManageConfig && onAddPatientClick && (
              <button
                type="button"
                onClick={onAddPatientClick}
                className="whitespace-nowrap rounded-xl border border-dashed border-sky-500/50 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
              >
                + Paciente
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tarjeta resumen del paciente activo */}
      {selectedPatient && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-medium text-slate-200">
              {calculateAge(selectedPatient.birth_date)} años ({selectedPatient.birth_date})
            </span>

            {selectedPatient.blood_type && (
              <span className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 font-bold text-rose-300">
                RH {selectedPatient.blood_type}
              </span>
            )}

            <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300">
              {selectedPatient.eps_name} ·{' '}
              {selectedPatient.eps_affiliation_type === 'cotizante'
                ? 'Cotizante'
                : `Beneficiario${selectedPatient.cotizante_name ? ` (Titular: ${selectedPatient.cotizante_name})` : ''}`}
            </span>

            {selectedPatient.document_number && (
              <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-300">
                {selectedPatient.document_type ?? 'ID'}: {selectedPatient.document_number}
              </span>
            )}
          </div>

          {selectedPatient.allergies && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-medium text-amber-200">
              ⚠ Alergias: {selectedPatient.allergies}
            </div>
          )}
        </div>
      )}
    </div>
  );
};