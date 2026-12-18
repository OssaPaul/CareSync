import React, { useState } from 'react';
import { PatientSwitcher } from './components/layout/PatientSwitcher';
import { useHouseholdContext } from './hooks/useHouseholdContext';
import { supabase } from './lib/supabase';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { CareLogPage } from './pages/CareLogPage';
import { LoginPage } from './pages/LoginPage';
import { PromoPage } from './pages/PromoPage';
import { MedicationsPage } from './pages/MedicationsPage';
import { PatientProfilePage } from './pages/PatientProfilePage';
import { TodayPage } from './pages/TodayPage';
import { VaultPage } from './pages/VaultPage';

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
  
  React.useEffect(() => {
    if (userId) {
      setActiveTab('today');
      setForceNewPatient(false);
    }
  }, [userId]);
  
  const handleSignOut = async () => {
    await supabase.auth.signOut();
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
              <div>
                <h1 className="text-sm font-bold leading-tight text-white">CareSync</h1>
                <p className="text-[11px] text-slate-400">
                  {currentRole ? `Rol: ${currentRole}` : 'Cuidado familiar'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Salir
            </button>
          </div>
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
    </div>
  );
}

export default App;