import React, { FormEvent, useState } from 'react';
import { PatientSwitcher } from './components/layout/PatientSwitcher';
import { useHouseholdContext } from './hooks/useHouseholdContext';
import { HouseholdRole } from './types/caresync';
import { supabase } from './lib/supabase';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { CareLogPage } from './pages/CareLogPage';
import { LoginPage } from './pages/LoginPage';
import { PromoPage } from './pages/PromoPage';
import { MedicationsPage } from './pages/MedicationsPage';
import { PatientProfilePage } from './pages/PatientProfilePage';
import { TodayPage } from './pages/TodayPage';
import { VaultPage } from './pages/VaultPage';
import {
  enableCareSyncPush,
  disableCareSyncPush,
  getPushDeviceStatus,
  type PushDeviceStatus,
} from "./pushClient";

type ActiveTab = 'today' | 'medications' | 'appointments' | 'carelog' | 'vault' | 'patient';

const NAV_TABS: { id: ActiveTab; label: string }[] = [
  { id: 'today', label: 'Hoy' },
  { id: 'medications', label: 'Kardex' },
  { id: 'appointments', label: 'Citas' },
  { id: 'carelog', label: 'Bitácora' },
  { id: 'vault', label: 'Bóveda' },
  { id: 'patient', label: 'Paciente' },
];

export function App() {
  const {
    userId,
    loading,
    error,
    households,
    selectedHouseholdId,
    setSelectedHouseholdId,
    currentRole,
    canManageConfig,
    canManageMembers,
    canRecordCare,
    patients,
    selectedPatient,
    selectedPatientId,
    setSelectedPatientId,
    subscriptionSummary,
    subscriptionLoading,
    canAddPatient,
    isSubscriptionBlocked,
    refreshSubscription,
    reportPayment,
    refreshAll,
    refreshPatients,
  } = useHouseholdContext();

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [forceNewPatient, setForceNewPatient] = useState<boolean>(false);
  const [currentUserName, setCurrentUserName] = useState<string>('');
  const [inviteMemberOpen, setInviteMemberOpen] = useState<boolean>(false);
  const [memberFullName, setMemberFullName] = useState<string>('');
  const [memberEmail, setMemberEmail] = useState<string>('');
  const [memberPassword, setMemberPassword] = useState<string>('');
  const [memberWhatsapp, setMemberWhatsapp] = useState<string>('');
  const [memberRole, setMemberRole] = useState<HouseholdRole>('caregiver');
  const [memberSaving, setMemberSaving] = useState<boolean>(false);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [memberFeedback, setMemberFeedback] = useState<string | null>(null);
  // Nuevos const para activar pushClient
  const [pushStatus, setPushStatus] = useState<PushDeviceStatus>("disabled");
const [pushBusy, setPushBusy] = useState<boolean>(false);
const [pushFeedback, setPushFeedback] = useState<string>("");

const vapidPublicKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined) || "";

React.useEffect(() => {
  let active = true;
  getPushDeviceStatus(selectedHouseholdId || null, userId || null).then((st) => {
    if (active) setPushStatus(st);
  });
  return () => {
    active = false;
  };
}, [selectedHouseholdId, userId]);

const handleTogglePush = async () => {
  if (!selectedHouseholdId || !userId || pushBusy) return;
  setPushBusy(true);
  setPushFeedback("");

  try {
    if (pushStatus === "enabled") {
      const res = await disableCareSyncPush({
        householdId: selectedHouseholdId,
        userId,
      });
      setPushFeedback(res.message);
      if (res.ok) setPushStatus("disabled");
    } else {
      const res = await enableCareSyncPush({
        householdId: selectedHouseholdId,
        userId,
        vapidPublicKey,
      });
      setPushFeedback(res.message);
      if (res.ok) setPushStatus("enabled");
      else if (Notification.permission === "denied") setPushStatus("denied");
    }
  } finally {
    setPushBusy(false);
  }
};

  React.useEffect(() => {
    if (userId) {
      setActiveTab('today');
      setForceNewPatient(false);
    }
  }, [userId]);

  React.useEffect(() => {
    if (!userId) {
      setCurrentUserName('');
      return;
    }

    let cancelled = false;

    const loadUserName = async () => {
      if (selectedHouseholdId) {
        const { data: member } = await supabase
          .from('household_members')
          .select('full_name')
          .eq('household_id', selectedHouseholdId)
          .eq('user_id', userId)
          .maybeSingle();

        if (!cancelled && member?.full_name) {
          setCurrentUserName(member.full_name);
          return;
        }
      }

      const { data: userData } = await supabase.auth.getUser();
      const metaName = userData.user?.user_metadata?.full_name as string | undefined;
      const fallback = metaName || userData.user?.email || '';
      if (!cancelled) {
        setCurrentUserName(fallback);
      }
    };

    void loadUserName();
    return () => {
      cancelled = true;
    };
  }, [userId, selectedHouseholdId]);
  
  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };
  	
  const handleAddMemberSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setMemberError(null);
    setMemberFeedback(null);

    if (!selectedHouseholdId) {
      setMemberError('No hay un hogar seleccionado.');
        return;
         }

         const cleanName = memberFullName.trim();
		 const cleanEmail = memberEmail.trim().toLowerCase();
         const cleanPassword = memberPassword.trim();
         const cleanWhatsapp = memberWhatsapp.trim();

         if (!cleanName || !cleanEmail || !cleanPassword) {
           setMemberError('Ingresa nombre, correo y contraseña.');
         return;
         }

         if (cleanPassword.length < 6) {
          setMemberError('La contraseña debe tener al menos 6 caracteres.');
          return;
         }
         setMemberSaving(true);
         try {
           const { data: sessionData } = await supabase.auth.getSession();
           const accessToken = sessionData.session?.access_token;
           if (!accessToken) {
             throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
           }

           const res = await fetch('/api/members/invite', {
             method: 'POST',
             headers: {
               'Content-Type': 'application/json',
               Authorization: `Bearer ${accessToken}`,
             },
             body: JSON.stringify({
			   household_id: selectedHouseholdId,
               full_name: cleanName,
               email: cleanEmail,
               password: cleanPassword,
               whatsapp: cleanWhatsapp,
               role: memberRole,
             }),
           });

           const json = (await res.json()) as {
             ok?: boolean;
             invited?: boolean;
             error?: string;
           };

           if (!res.ok || !json.ok) {
             throw new Error(json.error || 'No se pudo agregar el miembro.');
           }

           setMemberFeedback(
             json.invited
               ? `${cleanName} fue creado y vinculado al hogar. Ya puede ingresar con su correo y contraseña.`
               : `${cleanName} ya existía en Auth y fue vinculado al hogar.`
           );
		   setMemberFullName('');
           setMemberEmail('');
           setMemberPassword('');
           setMemberWhatsapp('');
           await refreshAll();
         } catch (err) {
           setMemberError(
             err instanceof Error ? err.message : 'No se pudo agregar el miembro.'
       );
    } finally {
      setMemberSaving(false);
    }
  };
  if (loading && !userId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Cargando CareSync...
      </div>
    );
  }
  
  if (!userId) {
    if (window.location.pathname === '/promo') {
      return <PromoPage onGoToApp={() => { window.location.href = '/'; }} />;
    }
    return <LoginPage />;
  }

  const hasHousehold = Boolean(selectedHouseholdId);
  const hasPatients = (patients ?? []).length > 0;
  const hasPathologies = (selectedPatient?.pathologies ?? []).length > 0;
  const needsClinicalTrigger = hasHousehold && hasPatients && !hasPathologies;

  const effectiveTab: ActiveTab = !hasHousehold
    ? 'patient'
    : !hasPatients && activeTab === 'today'
      ? 'patient'
      : needsClinicalTrigger && activeTab !== 'patient'
        ? 'patient'
        : activeTab;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 sm:py-4">
      <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col bg-slate-950 sm:min-h-[calc(100vh-2rem)] sm:rounded-[28px] sm:border sm:border-slate-800 sm:shadow-2xl">
        {/* Encabezado compacto tipo app móvil */}
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur sm:rounded-t-[28px]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl bg-sky-500 px-2.5 py-1 text-sm font-black text-slate-950">
                CS
              </span>
              <div className="min-w-0">
                <h1 className="text-sm font-bold leading-tight text-white">CareSync</h1>
                <p className="truncate text-[11px] text-slate-300">
                  {currentUserName ? `${currentUserName}` : 'Cuidado familiar'}
                  {currentRole ? ` · ${currentRole}` : ''}
                </p>
              </div>
            </div>
			
            <div className="flex shrink-0 items-center gap-1.5">
         {userId && selectedHouseholdId && (
           <button
             type="button"
             onClick={() => void handleTogglePush()}
             disabled={pushBusy || pushStatus === "unsupported" || pushStatus === "denied"}
             title="Activar o desactivar avisos Web Push de CareSync en este celular"
             className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
               pushStatus === "enabled"
                 ? "border border-emerald-500/40 bg-emerald-600/20 text-emerald-300"
                 : "bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-50"
             }`}
           >
             {pushBusy
               ? "Guardando..."
               : pushStatus === "enabled"
                 ? "Avisos ON"
                 : pushStatus === "denied"
                   ? "Bloqueados"
                   : pushStatus === "unsupported"
                     ? "No soportado"
                     : "Activar avisos"}
           </button>
         )}

         <button
           type="button"
           onClick={() => void handleSignOut()}
           className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
         >
           Salir
         </button>
       </div>
     </div>

     {pushFeedback && (
       <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-[11px] text-slate-200">
         <span>{pushFeedback}</span>
         <button
           type="button"
           onClick={() => setPushFeedback("")}
           className="text-slate-400 hover:text-white"
         >
           ✕
         </button>
       </div>
     )}
   </header>
		

        {/* Contenido principal en columna vertical */}
        <main className="flex-1 space-y-4 px-3.5 py-4 pb-24">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {hasHousehold && (
            <PatientSwitcher
              households={households ?? []}
              selectedHouseholdId={selectedHouseholdId}
              onSelectHousehold={(id) => {
                setForceNewPatient(false);
                setSelectedHouseholdId(id);
                setActiveTab('today');
              }}
              patients={patients ?? []}
              selectedPatient={selectedPatient}
              onSelectPatient={(id) => {
                setForceNewPatient(false);
                setSelectedPatientId(id);
                setActiveTab('today');
              }}
              canManageConfig={canManageConfig}
              canManageMembers={canManageMembers}
              onAddMemberClick={() => {
                setMemberError(null);
                setMemberFeedback(null);
                setInviteMemberOpen(true);
              }}
              onAddPatientClick={() => {
                setForceNewPatient(true);
                setActiveTab('patient');
              }}
            />
          )}

          {hasHousehold && effectiveTab === 'today' && (
            <TodayPage
              userId={userId}
              households={households ?? []}
              selectedHouseholdId={selectedHouseholdId}
              onSelectHousehold={(id) => {
                setForceNewPatient(false);
                setSelectedHouseholdId(id);
                setActiveTab('today');
              }}
              patients={patients ?? []}
              selectedPatient={selectedPatient}
              onSelectPatient={(id) => {
                setForceNewPatient(false);
                setSelectedPatientId(id);
                setActiveTab('today');
              }}
              canRecordCare={canRecordCare}
              subscriptionSummary={subscriptionSummary}
              isSubscriptionBlocked={isSubscriptionBlocked}
              onNavigateToTab={(tab) => setActiveTab(tab)}
            />
          )}

          {hasHousehold && effectiveTab === 'medications' && (
            <MedicationsPage
              userId={userId}
              selectedHouseholdId={selectedHouseholdId}
              selectedPatient={selectedPatient}
              canManageConfig={canManageConfig}
              canRecordCare={canRecordCare}
            />
          )}

          {hasHousehold && effectiveTab === 'appointments' && (
            <AppointmentsPage
              selectedHouseholdId={selectedHouseholdId}
              selectedPatient={selectedPatient}
              canManageConfig={canManageConfig}
              canRecordCare={canRecordCare}
            />
          )}

          {hasHousehold && effectiveTab === 'carelog' && (
            <CareLogPage
              userId={userId}
              selectedHouseholdId={selectedHouseholdId}
              selectedPatient={selectedPatient}
              canRecordCare={canRecordCare}
            />
          )}

          {hasHousehold && effectiveTab === 'vault' && (
            <VaultPage
              userId={userId}
              selectedHouseholdId={selectedHouseholdId}
              selectedPatient={selectedPatient}
              canManageConfig={canManageConfig}
            />
          )}

          {effectiveTab === 'patient' && (
            <PatientProfilePage
              userId={userId}
              selectedHouseholdId={selectedHouseholdId}
              selectedPatient={selectedPatient}
              canManageConfig={canManageConfig}
              onRefreshAll={refreshAll}
              onRefreshPatients={refreshPatients}
              forceNewPatient={forceNewPatient || (hasHousehold && !hasPatients)}
              onClearForceNewPatient={() => setForceNewPatient(false)}
              subscriptionSummary={subscriptionSummary}
              subscriptionLoading={subscriptionLoading}
              canAddPatient={canAddPatient}
              isSubscriptionBlocked={isSubscriptionBlocked}
              onRefreshSubscription={refreshSubscription}
              onReportPayment={reportPayment}
            />
          )}
        </main>

        {/* Barra inferior fija tipo app / APK */}
        <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-[430px] grid-cols-6 border-t border-slate-800 bg-slate-950/95 px-1.5 py-2 backdrop-blur sm:sticky sm:rounded-b-[28px]">
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-1 py-2 text-center text-[11px] font-semibold transition ${
                  isActive
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>

      {inviteMemberOpen && canManageMembers && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-[390px] rounded-2xl border border-slate-800 bg-slate-900 p-5 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white">Agregar miembro al hogar</h2>
              <button
                type="button"
                onClick={() => setInviteMemberOpen(false)}
                className="rounded-lg border border-slate-700 px-2 py-1 text-xs text-slate-300 hover:bg-slate-800"
              >
                Cerrar
              </button>
            </div>

            <form onSubmit={(e) => void handleAddMemberSubmit(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Nombre completo</label>
                <input
                  type="text"
                  value={memberFullName}
                  onChange={(e) => setMemberFullName(e.target.value)}
                  placeholder="Ej. Laura Ossa"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Correo electrónico</label>
                  <input
                    type="email"
                    value={memberEmail}
                    onChange={(e) => setMemberEmail(e.target.value)}
                    placeholder="familiar@correo.com"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">Contraseña</label>
                  <input
                    type="password"
                    value={memberPassword}
                    onChange={(e) => setMemberPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">WhatsApp</label>
                  <input
                    type="tel"
                    value={memberWhatsapp}
                    onChange={(e) => setMemberWhatsapp(e.target.value)}
                    placeholder="Ej. 3001234567"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                  />
                </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">Rol en el hogar</label>
                <select
                  value={memberRole}
                  onChange={(e) => setMemberRole(e.target.value as HouseholdRole)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="caregiver">Cuidador (caregiver)</option>
                  <option value="viewer">Solo lectura (viewer)</option>
                  <option value="admin">Administrador (admin)</option>
                </select>
              </div>

              {memberError && <p className="text-xs text-rose-300">{memberError}</p>}
              {memberFeedback && <p className="text-xs text-emerald-300">{memberFeedback}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteMemberOpen(false)}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={memberSaving}
                  className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                >
                  {memberSaving ? 'Guardando...' : 'Guardar miembro'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;