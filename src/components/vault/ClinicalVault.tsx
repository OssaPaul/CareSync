import React, { useMemo, useState } from 'react';
import { FieldHelp } from '../help/FieldHelp';
import {
  ClinicalDocumentCategory,
  ClinicalRecordAndDocument,
  PatientPathology,
  ServiceProvider,
} from '../../types/caresync';

interface ClinicalVaultProps {
  householdId: string;
  patientId: string;
  patientName: string;
  pathologies: PatientPathology[];
  providers: ServiceProvider[];
  documents: ClinicalRecordAndDocument[];
  canManageConfig: boolean;
  onUploadDocument: (params: {
    file: File;
    category: ClinicalDocumentCategory;
    title: string;
    documentDate: string;
    validUntil: string | null;
    pathologyId: string | null;
    providerId: string | null;
    clinicalSummary: string | null;
  }) => Promise<void>;
  onGetSignedUrl: (bucket: string, path: string) => Promise<string>;
  onArchiveDocument: (docId: string) => Promise<void>;
}

const CATEGORY_OPTIONS: { value: ClinicalDocumentCategory; label: string }[] = [
  { value: 'historia_clinica', label: 'Historia clínica' },
  { value: 'epicrisis', label: 'Epicrisis' },
  { value: 'orden_medica', label: 'Orden médica' },
  { value: 'autorizacion', label: 'Autorización EPS' },
  { value: 'resultado_laboratorio', label: 'Resultado de laboratorio' },
  { value: 'formula_medica', label: 'Fórmula médica' },
  { value: 'tutela_soporte', label: 'Soporte / tutela' },
  { value: 'otro', label: 'Otro documento' },
];

function getTodayDateString(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const ClinicalVault: React.FC<ClinicalVaultProps> = ({
  patientName,
  pathologies,
  providers,
  documents,
  canManageConfig,
  onUploadDocument,
  onGetSignedUrl,
  onArchiveDocument,
}) => {
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [category, setCategory] = useState<ClinicalDocumentCategory>('historia_clinica');
  const [title, setTitle] = useState('');
  const [documentDate, setDocumentDate] = useState<string>(() => getTodayDateString());
  const [validUntil, setValidUntil] = useState<string>('');
  const [pathologyId, setPathologyId] = useState<string>('');
  const [providerId, setProviderId] = useState<string>('');
  const [clinicalSummary, setClinicalSummary] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);

  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [includeArchived, setIncludeArchived] = useState<boolean>(false);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const pathologyMap = new Map<string, PatientPathology>();
  for (const p of pathologies) pathologyMap.set(p.id, p);

  const providerMap = new Map<string, ServiceProvider>();
  for (const pr of providers) providerMap.set(pr.id, pr);

  const visibleDocuments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return documents.filter((doc) => {
      if (!includeArchived && doc.is_archived) return false;
      if (filterCategory !== 'all' && doc.category !== filterCategory) return false;
      if (!q) return true;
      const inTitle = doc.title.toLowerCase().includes(q);
      const inSummary = (doc.clinical_summary ?? '').toLowerCase().includes(q);
      return inTitle || inSummary;
    });
  }, [documents, includeArchived, filterCategory, searchQuery]);

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageConfig || !selectedFile || !title.trim() || !documentDate) return;

    setUploading(true);
    setFeedback(null);
    try {
      await onUploadDocument({
        file: selectedFile,
        category,
        title: title.trim(),
        documentDate,
        validUntil: validUntil || null,
        pathologyId: pathologyId || null,
        providerId: providerId || null,
        clinicalSummary: clinicalSummary.trim() || null,
      });

      setTitle('');
      setValidUntil('');
      setPathologyId('');
      setProviderId('');
      setClinicalSummary('');
      setSelectedFile(null);
      setShowUploadForm(false);
      setFeedback({ type: 'ok', text: 'Documento guardado en la bóveda clínica.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Error subiendo documento',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleOpenDocument = async (doc: ClinicalRecordAndDocument) => {
    setOpeningDocId(doc.id);
    setFeedback(null);
    try {
      const signedUrl = await onGetSignedUrl(doc.storage_bucket, doc.storage_path);
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'No se pudo generar el enlace seguro',
      });
    } finally {
      setOpeningDocId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Historias Clínicas y Bóveda Documental · {patientName}
          </h2>
          <p className="text-xs text-slate-400">
            Historial persistente ordenado por fecha, sin borrado destructivo y con acceso privado.
          </p>
        </div>

        {canManageConfig && (
          <button
            type="button"
            onClick={() => setShowUploadForm((prev) => !prev)}
            className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-sky-400"
          >
            {showUploadForm ? 'Cerrar carga' : '+ Subir documento / historia'}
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

      {/* Formulario de carga de documento clínico */}
      {showUploadForm && canManageConfig && (
        <form
          onSubmit={handleSubmitUpload}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-800 bg-slate-900 p-5 md:grid-cols-3"
        >
          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Categoría * <FieldHelp fieldKey="clinical_doc_category" />
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ClinicalDocumentCategory)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-200">
              Título descriptivo del documento *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Historia clínica consulta cardiología / Hemograma completo"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Fecha del documento * <FieldHelp fieldKey="document_date" />
            </label>
            <input
              type="date"
              required
              value={documentDate}
              onChange={(e) => setDocumentDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Válido hasta (opcional) <FieldHelp fieldKey="clinical_doc_valid_until" />
            </label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">
              Archivo (PDF o imagen) *
            </label>
            <input
              type="file"
              required
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-200">Patología asociada</label>
            <select
              value={pathologyId}
              onChange={(e) => setPathologyId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            >
              <option value="">General / Sin patología específica</option>
              {pathologies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-200">
              IPS / Entidad / Especialista emisor
            </label>
            <select
              value={providerId}
              onChange={(e) => setProviderId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            >
              <option value="">No especificado</option>
              {providers.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  {pr.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              Resumen clínico o notas para consulta <FieldHelp fieldKey="clinical_summary_notes" />
            </label>
            <textarea
              rows={2}
              placeholder="Hallazgos principales, recomendaciones médicas o datos clave para mostrar al especialista"
              value={clinicalSummary}
              onChange={(e) => setClinicalSummary(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={uploading}
              className="rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {uploading ? 'Subiendo archivo...' : 'Guardar en bóveda clínica'}
            </button>
          </div>
        </form>
      )}

      {/* Filtros y búsqueda */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] text-slate-400">Categoría</label>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="mt-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white"
            >
              <option value="all">Todas las categorías</option>
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400">Buscar</label>
            <input
              type="text"
              placeholder="Título o resumen..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="mt-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-white"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="h-4 w-4 rounded border-slate-600 bg-slate-800"
          />
          <span>Mostrar archivados</span>
        </label>
      </div>

      {/* Listado cronológico de documentos e historias clínicas */}
      {visibleDocuments.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          No hay historias clínicas ni documentos que coincidan con el filtro.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleDocuments.map((doc) => {
            const path = doc.pathology_id ? pathologyMap.get(doc.pathology_id) : null;
            const prov = doc.provider_id ? providerMap.get(doc.provider_id) : null;

            return (
              <div
                key={doc.id}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-sky-500/15 px-2.5 py-0.5 text-xs font-semibold text-sky-300">
                        Fecha doc: {doc.document_date}
                      </span>
                      <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                        {doc.category}
                      </span>
                      {doc.valid_until && (
                        <span className="rounded-lg bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-300">
                          Válido hasta: {doc.valid_until}
                        </span>
                      )}
                      {doc.is_archived && (
                        <span className="rounded-lg bg-slate-700 px-2.5 py-0.5 text-xs text-slate-300">
                          Archivado
                        </span>
                      )}
                    </div>

                    <h3 className="mt-2 text-base font-bold text-white">{doc.title}</h3>

                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      {path && <span>Patología: {path.name}</span>}
                      {prov && <span>Entidad: {prov.name}</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={openingDocId === doc.id}
                      onClick={() => void handleOpenDocument(doc)}
                      className="rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                    >
                      {openingDocId === doc.id ? 'Abriendo...' : 'Abrir soporte'}
                    </button>

                    {canManageConfig && !doc.is_archived && (
                      <button
                        type="button"
                        onClick={() => void onArchiveDocument(doc.id)}
                        className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-700"
                      >
                        Archivar
                      </button>
                    )}
                  </div>
                </div>

                {doc.clinical_summary && (
                  <p className="mt-3 rounded-xl bg-slate-800/60 px-3.5 py-2 text-xs text-slate-200">
                    {doc.clinical_summary}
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