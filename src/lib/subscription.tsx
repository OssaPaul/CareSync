import type {
  HouseholdSubscription,
  SubscriptionApiResponse,
  SubscriptionPlanCatalogItem,
  SubscriptionPlanCode,
  SubscriptionStatus,
  SubscriptionSummary,
} from '../types/caresync';

export type {
  HouseholdSubscription,
  SubscriptionApiResponse,
  SubscriptionPlanCatalogItem as PlanCatalogItem,
  SubscriptionPlanCode as PlanCode,
  SubscriptionStatus,
  SubscriptionSummary,
};

const PLAN_RANK: Record<SubscriptionPlanCode, number> = {
  familiar_20k: 1,
  cuidador_30k: 2,
  premium_50k: 3,
};

const FALLBACK_RECOMMENDED_PLAN: SubscriptionPlanCatalogItem = {
  plan_code: 'familiar_20k',
  plan_name: 'Plan Familiar',
  monthly_price_cop: 20000,
  max_active_patients: 2,
};

function diffDaysCeil(isoDate: string | null, nowMs: number): number | null {
  if (!isoDate) return null;
  const targetMs = new Date(isoDate).getTime();
  if (Number.isNaN(targetMs)) return null;
  return Math.max(0, Math.ceil((targetMs - nowMs) / 86_400_000));
}

export function buildSubscriptionSummary(
  data: SubscriptionApiResponse,
  nowMs = Date.now()
): SubscriptionSummary {
  const sub = data.subscription;
  const activePatients = data.active_patients ?? 0;
  const recommendedPlan = data.recommended_plan ?? FALLBACK_RECOMMENDED_PLAN;  
  if (!sub) {
    return {
      subscription: null,
      activePatients,
      recommendedPlan,
      daysRemaining: null,
      graceDaysRemaining: null,
      isOverQuota: false,
      needsUpgrade: false,
      isBlocked: true,
      isReadOnly: true,
      canAddPatient: false,
      statusLabel: 'Sin suscripción',
    };
  }

  const daysRemaining =
    sub.status === 'trialing'
      ? diffDaysCeil(sub.trial_ends_at, nowMs)
      : sub.status === 'active'
        ? diffDaysCeil(sub.current_period_end, nowMs)
        : null;

  const graceDaysRemaining =
    sub.status === 'grace_period' ? diffDaysCeil(sub.grace_until, nowMs) : null;

  const maxPatients = sub.max_active_patients;
  const isOverQuota = maxPatients !== null && activePatients > maxPatients;
  const needsUpgrade =
    PLAN_RANK[recommendedPlan.plan_code] > PLAN_RANK[sub.plan_code] || isOverQuota;

  const isBlocked = sub.status === 'past_due' || sub.status === 'canceled';
  const isReadOnly = isBlocked;
  const canAddPatient =
    !isBlocked && (maxPatients === null || activePatients < maxPatients);

  const statusLabelMap: Record<SubscriptionStatus, string> = {
    trialing: 'Prueba de 7 días',
    grace_period: 'Periodo de gracia',
    active: 'Activa',
    past_due: 'Pendiente de pago',
    canceled: 'Cancelada',
  };

  return {
    subscription: sub,
    activePatients,
    recommendedPlan,
    daysRemaining,
    graceDaysRemaining,
    isOverQuota,
    needsUpgrade,
    isBlocked,
    isReadOnly,
    canAddPatient,
    statusLabel: statusLabelMap[sub.status],
  };
}