import { FormEvent, useEffect, useState } from 'react';
import { SubscriptionPlanCode } from '../../types/caresync';
import { SubscriptionSummary } from '../../lib/subscription';

interface ReportPaymentPayload {
  plan_code: SubscriptionPlanCode;
  amount_cop: number;
  payment_method?: string;
  payment_reference?: string;
  proof_url?: string;
  notes?: string;
}

interface SubscriptionPanelProps {
  summary: SubscriptionSummary | null;
  loading: boolean;
  canManageConfig: boolean;
  onReportPayment: (payload: ReportPaymentPayload) => Promise<unknown>;
  onRefresh: () => Promise<void>;
}

const PLAN_OPTIONS: Array<{
  code: SubscriptionPlanCode;
  label: string;
  amount: number;
}> = [
  { code: 'familiar_20k', label: 'Plan Familiar (hasta 2 pacientes)', amount: 20000 },
  { code: 'cuidador_30k', label: 'Plan Cuidador-Enfermero (hasta 5 pacientes)', amount: 30000 },
  { code: 'premium_50k', label: 'Plan Premium (pacientes ilimitados)', amount: 50000 },
];

export function SubscriptionPanel({
  summary,
  loading,
  canManageConfig,
  onReportPayment,
  onRefresh,
}: SubscriptionPanelProps) {
  const [planCode, setPlanCode] = useState<SubscriptionPlanCode>(
    summary?.recommendedPlan.plan_code ?? 'familiar_20k'
  );
  const [paymentMethod, setPaymentMethod] = useState('transferencia_nequi');
  const [paymentReference, setPaymentReference] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (summary?.recommendedPlan.plan_code) {
      setPlanCode(summary.recommendedPlan.plan_code);
    }
  }, [summary?.recommendedPlan.plan_code]);

  if (loading && !summary) {
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-300">
        Cargando estado de suscripción...
      </div>
    );
  }

  if (!summary) return null;

  const selectedPlan =
    PLAN_OPTIONS.find((p) => p.code === planCode) ?? PLAN_OPTIONS[0];

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await onReportPayment({
        plan_code: selectedPlan.code,
        amount_cop: selectedPlan.amount,
        payment_method: paymentMethod,
        payment_reference: paymentReference.trim() || undefined,
        proof_url: proofUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setPaymentReference('');
      setProofUrl('');
      setNotes('');
      setFeedback('Comprobante enviado. Quedó en estado pendiente de verificación.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo reportar el pago');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Suscripción del hogar</h3>
          <p className="text-xs text-slate-400">
            Estado: <strong className="text-sky-300">{summary.statusLabel}</strong> ·
            Pacientes activos: <strong>{summary.activePatients}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void onRefresh()}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs hover:bg-slate-800"
        >
          Actualizar
        </button>
      </div>

      {summary.daysRemaining !== null && (
        <p className="text-sm text-slate-200">
          Días restantes en el ciclo actual: <strong>{summary.daysRemaining}</strong>
        </p>
      )}

      {summary.graceDaysRemaining !== null && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          Periodo de gracia activo: quedan <strong>{summary.graceDaysRemaining}</strong> días
          para reportar el pago antes de pasar a solo lectura.
        </div>
      )}

      {summary.isBlocked && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-200">
          La suscripción está bloqueada o pendiente de pago. Reporta tu comprobante para
          reactivar la operación.
        </div>
      )}

      {summary.needsUpgrade && (
        <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 text-sm text-sky-200">
          Sugerencia de cambio de plan: <strong>{summary.recommendedPlan.plan_name}</strong>{' '}
          (${summary.recommendedPlan.monthly_price_cop.toLocaleString('es-CO')} COP/mes).
        </div>
      )}

      {canManageConfig && (
        <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-800 pt-4">
          <p className="text-sm font-medium text-slate-200">Reportar comprobante de pago</p>

          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={planCode}
              onChange={(e) => setPlanCode(e.target.value as SubscriptionPlanCode)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            >
              {PLAN_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label} — ${opt.amount.toLocaleString('es-CO')}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              placeholder="Método (ej. transferencia_nequi)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="Referencia / comprobante"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder="URL del soporte (opcional)"
              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notas adicionales (opcional)"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />

          {errorMsg && <p className="text-xs text-rose-300">{errorMsg}</p>}
          {feedback && <p className="text-xs text-emerald-300">{feedback}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50"
          >
            {submitting ? 'Enviando...' : 'Reportar pago'}
          </button>
        </form>
      )}
    </section>
  );
}