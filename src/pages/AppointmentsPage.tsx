import React, { useCallback, useEffect, useState } from 'react';
import { AppointmentsBoard } from '../components/appointments/AppointmentsBoard';
import { PatientWithPathologies } from '../hooks/useHouseholdContext';
import { supabase } from '../lib/supabase';
import {
  AppointmentAndAuthorization,
  AppointmentStatus,
  ServiceProvider,
} from '../types/caresync';

interface AppointmentsPageProps {
  selectedHouseholdId: string | null;
  selectedPatient: PatientWithPathologies | null;
  canManageConfig: boolean;
  canRecordCare: boolean;
}

export const AppointmentsPage: React.FC<AppointmentsPageProps> = ({
  selectedHouseholdId,
  selectedPatient,
  canManageConfig,
  canRecordCare,
}) => {
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [appointments, setAppointments] = useState<AppointmentAndAuthorization[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!selectedHouseholdId || !selectedPatient) return;
    setLoading(true);
    try {
      const [provRes, apptRes] = await Promise.all([
        supabase
          .from('service_providers')
          .select('*')
          .eq('household_id', selectedHouseholdId)
          .order('name', { ascending: true }),
        supabase
          .from('appointments_and_authorizations')
          .select('*')
          .eq('patient_id', selectedPatient.id)
          .order('scheduled_at', { ascending: true }),
      ]);

      if (provRes.error) throw new Error(provRes.error.message);
      if (apptRes.error) throw new Error(apptRes.error.message);

      setProviders((provRes.data ?? []) as ServiceProvider[]);
      setAppointments((apptRes.data ?? []) as AppointmentAndAuthorization[]);
    } finally {
      setLoading(false);
    }
  }, [selectedHouseholdId, selectedPatient]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!selectedHouseholdId || !selectedPatient) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
        Selecciona un hogar y un paciente para gestionar citas y autorizaciones.
      </div>
    );
  }

  const handleCreateProvider = async (
    payload: Omit<ServiceProvider, 'id' | 'created_at' | 'updated_at'>
  ) => {
    const { error } = await supabase.from('service_providers').insert(payload);
    if (error) throw new Error(error.message);
    await loadData();
  };

  const handleCreateAppointment = async (
    payload: Omit<AppointmentAndAuthorization, 'id' | 'created_at' | 'updated_at'>
  ) => {
    const { error } = await supabase.from('appointments_and_authorizations').insert(payload);
    if (error) throw new Error(error.message);
    await loadData();
  };

  const handleUpdateAppointmentStatus = async (id: string, status: AppointmentStatus) => {
    const { error } = await supabase
      .from('appointments_and_authorizations')
      .update({ status })
      .eq('id', id);
    if (error) throw new Error(error.message);
    await loadData();
  };

  if (loading && appointments.length === 0 && providers.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
        Cargando citas y autorizaciones de {selectedPatient.full_name}...
      </div>
    );
  }

  return (
    <AppointmentsBoard
      householdId={selectedHouseholdId}
      patientId={selectedPatient.id}
      patientName={selectedPatient.full_name}
      pathologies={selectedPatient.pathologies}
      providers={providers}
      appointments={appointments}
      canManageConfig={canManageConfig}
      canRecordCare={canRecordCare}
      onCreateProvider={handleCreateProvider}
      onCreateAppointment={handleCreateAppointment}
      onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
    />
  );
};