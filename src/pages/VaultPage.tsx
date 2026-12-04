import React, { useCallback, useEffect, useState } from 'react';
import { ClinicalVault } from '../components/vault/ClinicalVault';
import { PatientWithPathologies } from '../hooks/useHouseholdContext';
import { supabase } from '../lib/supabase';
import {
  ClinicalDocumentCategory,
  ClinicalRecordAndDocument,
  ServiceProvider,
} from '../types/caresync';

interface VaultPageProps {
  userId: string | null;
  selectedHouseholdId: string | null;
  selectedPatient: PatientWithPathologies | null;
  canManageConfig: boolean;
}

export const VaultPage: React.FC<VaultPageProps> = ({
  userId,
  selectedHouseholdId,
  selectedPatient,
  canManageConfig,
}) => {
  const [documents, setDocuments] = useState<ClinicalRecordAndDocument[]>([]);
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const loadVaultData = useCallback(async () => {
    if (!selectedHouseholdId || !selectedPatient) return;
    setLoading(true);
    try {
      const [docsRes, provRes] = await Promise.all([
        supabase
          .from('clinical_records_and_documents')
          .select('*')
          .eq('patient_id', selectedPatient.id)
          .order('document_date', { ascending: false }),
        supabase
          .from('service_providers')
          .select('*')
          .eq('household_id', selectedHouseholdId)
          .order('name', { ascending: true }),
      ]);

      if (docsRes.error) throw new Error(docsRes.error.message);
      if (provRes.error) throw new Error(provRes.error.message);

      setDocuments((docsRes.data ?? []) as ClinicalRecordAndDocument[]);
      setProviders((provRes.data ?? []) as ServiceProvider[]);
    } finally {
      setLoading(false);
    }
  }, [selectedHouseholdId, selectedPatient]);

  useEffect(() => {
    void loadVaultData();
  }, [loadVaultData]);

  if (!selectedHouseholdId || !selectedPatient) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
        Selecciona un hogar y un paciente para acceder a la bóveda clínica.
      </div>
    );
  }

  const handleUploadDocument = async (params: {
    file: File;
    category: ClinicalDocumentCategory;
    title: string;
    documentDate: string;
    validUntil: string | null;
    pathologyId: string | null;
    providerId: string | null;
    clinicalSummary: string | null;
  }) => {
    const safeName = params.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${selectedHouseholdId}/${selectedPatient.id}/${Date.now()}_${safeName}`;
    const bucket = 'clinical-vault';

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, params.file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    let memberId: string | null = null;
    if (userId) {
      const { data: memberRow } = await supabase
        .from('household_members')
        .select('id')
        .eq('household_id', selectedHouseholdId)
        .eq('user_id', userId)
        .maybeSingle();
      memberId = memberRow?.id ?? null;
    }

    const { error: insertError } = await supabase
      .from('clinical_records_and_documents')
      .insert({
        patient_id: selectedPatient.id,
        pathology_id: params.pathologyId,
        provider_id: params.providerId,
        category: params.category,
        title: params.title,
        document_date: params.documentDate,
        valid_until: params.validUntil,
        clinical_summary: params.clinicalSummary,
        storage_bucket: bucket,
        storage_path: storagePath,
        uploaded_by_member_id: memberId,
        is_archived: false,
      });

    if (insertError) {
      throw new Error(insertError.message);
    }

    await loadVaultData();
  };

  const handleGetSignedUrl = async (bucket: string, path: string): Promise<string> => {
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120);
    if (error || !data?.signedUrl) {
      throw new Error(error?.message ?? 'No se pudo generar el enlace seguro');
    }
    return data.signedUrl;
  };

  const handleArchiveDocument = async (docId: string) => {
    const { error } = await supabase
      .from('clinical_records_and_documents')
      .update({ is_archived: true })
      .eq('id', docId);
    if (error) {
      throw new Error(error.message);
    }
    await loadVaultData();
  };

  if (loading && documents.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
        Cargando bóveda documental de {selectedPatient.full_name}...
      </div>
    );
  }

  return (
    <ClinicalVault
      householdId={selectedHouseholdId}
      patientId={selectedPatient.id}
      patientName={selectedPatient.full_name}
      pathologies={selectedPatient.pathologies}
      providers={providers}
      documents={documents}
      canManageConfig={canManageConfig}
      onUploadDocument={handleUploadDocument}
      onGetSignedUrl={handleGetSignedUrl}
      onArchiveDocument={handleArchiveDocument}
    />
  );
};