interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsFetcher;
  BREVO_API_KEY: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
}

interface HouseholdSubscriptionRow {
  id: string;
  household_id: string;
  owner_user_id: string;
  billing_email: string;
  plan_code: "familiar_20k" | "cuidador_30k" | "premium_50k";
  plan_name: string;
  monthly_price_cop: number;
  max_active_patients: number | null;
  status: "trialing" | "grace_period" | "active" | "past_due" | "canceled";
  trial_started_at: string;
  trial_ends_at: string;
  current_period_start: string | null;
  current_period_end: string | null;
  grace_until: string | null;
  last_notice_key: string | null;
}

const PLAN_CATALOG = {
  familiar_20k: {
    plan_code: "familiar_20k",
    plan_name: "Plan Familiar",
    monthly_price_cop: 20000,
    max_active_patients: 2,
  },
  cuidador_30k: {
    plan_code: "cuidador_30k",
    plan_name: "Plan Cuidador-Enfermero",
    monthly_price_cop: 30000,
    max_active_patients: 5,
  },
  premium_50k: {
    plan_code: "premium_50k",
    plan_name: "Plan Premium",
    monthly_price_cop: 50000,
    max_active_patients: null,
  },
} as const;

const GRACE_DAYS = 3;

function hasSupabaseConfig(env: Env): env is Env & {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
} {
  return Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
}

async function sbRequest(
  env: Env & { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string },
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const url = `${env.SUPABASE_URL.replace(/\/+$/, "")}/rest/v1/${path}`;
  const headers = new Headers(init.headers);
  headers.set("apikey", env.SUPABASE_SERVICE_ROLE_KEY);
  headers.set("Authorization", `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`);
  headers.set("Content-Type", "application/json");
  if (!headers.has("Prefer")) {
    headers.set("Prefer", "return=representation");
  }
  return fetch(url, { ...init, headers });
}

async function countActivePatients(
  env: Env & { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string },
  householdId: string
): Promise<number> {
  const res = await sbRequest(
    env,
    `patients?household_id=eq.${encodeURIComponent(householdId)}&is_active=eq.true&select=id`,
    {
      method: "GET",
      headers: { Prefer: "count=exact" },
    }
  );
  if (!res.ok) return 0;
  const contentRange = res.headers.get("content-range");
  if (contentRange) {
    const total = Number(contentRange.split("/")[1]);
    if (!Number.isNaN(total)) return total;
  }
  const rows = (await res.json()) as Array<{ id: string }>;
  return Array.isArray(rows) ? rows.length : 0;
}

function suggestedPlanForPatients(activePatients: number) {
  if (activePatients <= 2) return PLAN_CATALOG.familiar_20k;
  if (activePatients <= 5) return PLAN_CATALOG.cuidador_30k;
  return PLAN_CATALOG.premium_50k;
}

async function sendSubscriptionNoticeEmail(
  env: Env,
  params: {
    toEmail: string;
    subject: string;
    headline: string;
    bodyHtml: string;
  }
): Promise<boolean> {
  if (!params.toEmail || !env.BREVO_API_KEY) return false;

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": env.BREVO_API_KEY,
    },
    body: JSON.stringify({
      sender: { name: "CareSync · Cuidado Familiar", email: "noreply@artrsllc.com" },
      to: [{ email: params.toEmail }],
      subject: params.subject,
      htmlContent: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:28px;border-radius:16px;">
          <h2 style="color:#38bdf8;margin-top:0;">${params.headline}</h2>
          <div style="line-height:1.6;color:#cbd5e1;">${params.bodyHtml}</div>
          <p style="text-align:center;margin:28px 0;">
            <a href="https://caresync.paulossa1961.workers.dev" style="background:#0ea5e9;color:#082f49;font-weight:bold;padding:14px 26px;border-radius:10px;text-decoration:none;display:inline-block;">
              Ingresar a CareSync
            </a>
          </p>
          <p style="font-size:13px;color:#94a3b8;border-top:1px solid #1e293b;padding-top:16px;">
            Planes mensuales en CareSync:<br/>
            • <strong>Plan Familiar</strong> (hasta 2 pacientes): $20.000 COP/mes<br/>
            • <strong>Plan Cuidador-Enfermero</strong> (hasta 5 pacientes): $30.000 COP/mes<br/>
            • <strong>Plan Premium</strong> (más de 5 pacientes): $50.000 COP/mes
          </p>
        </div>
      `,
    }),
  });

  return res.ok;
}

export async function runDailySubscriptionControl(env: Env): Promise<void> {
  if (!hasSupabaseConfig(env)) {
    console.warn("SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY no configurados en el Worker.");
    return;
  }

  const now = new Date();
  const nowMs = now.getTime();

  const res = await sbRequest(
    env,
    `household_subscriptions?status=in.(trialing,grace_period,active)&select=*`,
    { method: "GET" }
  );

  if (!res.ok) {
    console.error("Error leyendo household_subscriptions:", await res.text());
    return;
  }

  const subs = (await res.json()) as HouseholdSubscriptionRow[];

  for (const sub of subs) {
    const activePatients = await countActivePatients(env, sub.household_id);
    const recommended = suggestedPlanForPatients(activePatients);

    const planSummaryHtml = `
      <p><strong>Pacientes activos en tu hogar:</strong> ${activePatients} · <strong>Plan sugerido:</strong> ${recommended.plan_name} ($${recommended.monthly_price_cop.toLocaleString("es-CO")} COP/mes)</p>
      <ul style="padding-left:18px;">
        <li><strong>Plan Familiar ($20.000 COP/mes):</strong> hasta 2 pacientes activos.</li>
        <li><strong>Plan Cuidador-Enfermero ($30.000 COP/mes):</strong> hasta 5 pacientes activos.</li>
        <li><strong>Plan Premium ($50.000 COP/mes):</strong> más de 5 pacientes activos.</li>
      </ul>
    `;

    // 1. Fin de prueba de 7 días -> pasa a periodo de gracia de 3 días para pagar
    if (sub.status === "trialing" && nowMs >= new Date(sub.trial_ends_at).getTime()) {
      const graceUntilIso = new Date(nowMs + GRACE_DAYS * 86400000).toISOString();
      const noticeKey = "trial_ended_grace";
      const alreadySent = sub.last_notice_key === noticeKey;

      await sbRequest(
        env,
        `household_subscriptions?id=eq.${encodeURIComponent(sub.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: "grace_period",
            grace_until: graceUntilIso,
            last_notice_key: noticeKey,
            last_notice_sent_at: alreadySent ? undefined : now.toISOString(),
            updated_at: now.toISOString(),
          }),
        }
      );

      if (!alreadySent) {
        await sendSubscriptionNoticeEmail(env, {
          toEmail: sub.billing_email,
          subject: "Tu prueba de 7 días en CareSync terminó — tienes 3 días para activar tu plan",
          headline: "Tu prueba gratuita de 7 días ha finalizado",
          bodyHtml: `
            <p>Tu periodo de prueba de 7 días en <strong>CareSync</strong> ha concluido.</p>
            <p>Tienes un <strong>periodo de gracia de ${GRACE_DAYS} días</strong> (hasta el ${new Date(graceUntilIso).toLocaleDateString("es-CO")}) para realizar tu pago y reportar el comprobante sin perder el acceso a tu información clínica.</p>
            ${planSummaryHtml}
          `,
        });
      }
      continue;
    }

    // 2. Suscripción mensual activa: aviso 3 días antes o vencimiento al corte
    if (sub.status === "active" && sub.current_period_end) {
      const periodEndMs = new Date(sub.current_period_end).getTime();
      const daysUntilEnd = (periodEndMs - nowMs) / 86400000;

      if (daysUntilEnd > 0 && daysUntilEnd <= 3) {
        const noticeKey = `renew_due_${sub.current_period_end.slice(0, 10)}`;
        if (sub.last_notice_key !== noticeKey) {
          const sent = await sendSubscriptionNoticeEmail(env, {
            toEmail: sub.billing_email,
            subject: "Recordatorio: tu mensualidad de CareSync vence pronto",
            headline: "Próxima renovación mensual de CareSync",
            bodyHtml: `
              <p>Tu ciclo mensual actual vence el <strong>${new Date(sub.current_period_end).toLocaleDateString("es-CO")}</strong>.</p>
              <p>Renueva a tiempo o reporta tu comprobante de pago para mantener activo tu hogar sin interrupciones.</p>
              ${planSummaryHtml}
            `,
          });
          if (sent) {
            await sbRequest(
              env,
              `household_subscriptions?id=eq.${encodeURIComponent(sub.id)}`,
              {
                method: "PATCH",
                body: JSON.stringify({
                  last_notice_key: noticeKey,
                  last_notice_sent_at: now.toISOString(),
                  updated_at: now.toISOString(),
                }),
              }
            );
          }
        }
        continue;
      }

      if (nowMs >= periodEndMs) {
        const graceUntilIso = new Date(nowMs + GRACE_DAYS * 86400000).toISOString();
        const noticeKey = `period_grace_${sub.current_period_end.slice(0, 10)}`;

        await sbRequest(
          env,
          `household_subscriptions?id=eq.${encodeURIComponent(sub.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              status: "grace_period",
              grace_until: graceUntilIso,
              last_notice_key: noticeKey,
              last_notice_sent_at: now.toISOString(),
              updated_at: now.toISOString(),
            }),
          }
        );

        if (sub.last_notice_key !== noticeKey) {
          await sendSubscriptionNoticeEmail(env, {
            toEmail: sub.billing_email,
            subject: "Mensualidad vencida en CareSync — periodo de gracia activo",
            headline: "Tu suscripción mensual llegó a su fecha de corte",
            bodyHtml: `
              <p>Tu periodo mensual venció y activamos un <strong>periodo de gracia de ${GRACE_DAYS} días</strong> (hasta el ${new Date(graceUntilIso).toLocaleDateString("es-CO")}) para que completes tu pago.</p>
              ${planSummaryHtml}
            `,
          });
        }
        continue;
      }
    }

    // 3. Fin del periodo de gracia sin pago aprobado -> pasa a past_due
    if (sub.status === "grace_period" && sub.grace_until) {
      const graceEndMs = new Date(sub.grace_until).getTime();
      if (nowMs >= graceEndMs) {
        const noticeKey = `past_due_${sub.grace_until.slice(0, 10)}`;
        await sbRequest(
          env,
          `household_subscriptions?id=eq.${encodeURIComponent(sub.id)}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              status: "past_due",
              last_notice_key: noticeKey,
              last_notice_sent_at: now.toISOString(),
              updated_at: now.toISOString(),
            }),
          }
        );

        if (sub.last_notice_key !== noticeKey) {
          await sendSubscriptionNoticeEmail(env, {
            toEmail: sub.billing_email,
            subject: "Suscripción de CareSync en estado pendiente de pago",
            headline: "El periodo de gracia ha finalizado",
            bodyHtml: `
              <p>El periodo de gracia de ${GRACE_DAYS} días ha terminado. Tus datos clínicos permanecen guardados en <strong>CareSync</strong>, pero para registrar o editar pacientes/operación debes reportar tu pago mensual.</p>
              ${planSummaryHtml}
            `,
          });
        }
      }
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // 1. Captura de lead /promo + envío inmediato vía Brevo (existente)
    if (url.pathname === "/api/lead" && request.method === "POST") {
      try {
        const body = (await request.json()) as {
          nombre?: string;
          email?: string;
          whatsapp?: string;
          plan?: string;
          utm?: string;
        };

        const nombre = (body.nombre || "").trim();
        const email = (body.email || "").trim().toLowerCase();
        const rawWhatsapp = (body.whatsapp || "").replace(/\s+/g, "").trim();
        const whatsapp = /^3\d{9}$/.test(rawWhatsapp) ? `+57${rawWhatsapp}` : rawWhatsapp;
        const plan = (body.plan || "Plan Familiar (hasta 2 pacientes · $20.000/mes)").trim();
        const utm = (body.utm || "directo").trim();

        if (!nombre || !email || !whatsapp) {
          return Response.json(
            { ok: false, error: "Nombre, correo y WhatsApp son obligatorios." },
            { status: 400 }
          );
        }

        const BREVO_LIST_ID = 3;

        const contactRes = await fetch("https://api.brevo.com/v3/contacts", {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/json",
            "api-key": env.BREVO_API_KEY,
          },
          body: JSON.stringify({
            email,
            attributes: {
              NOMBRE: nombre,
              WHATSAPP: whatsapp,
              PLAN_INTERES: plan,
            },
            listIds: [BREVO_LIST_ID],
            updateEnabled: true,
          }),
        });

        if (!contactRes.ok) {
          const errDetail = await contactRes.text();
          return Response.json(
            { ok: false, error: "Error registrando en Brevo", detail: errDetail },
            { status: 502 }
          );
        }

        await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            accept: "application/json",
            "content-type": "application/json",
            "api-key": env.BREVO_API_KEY,
          },
          body: JSON.stringify({
            sender: { name: "CareSync · Cuidado Familiar", email: "noreply@artrsllc.com" },
            to: [{ email, name: nombre }],
            subject: "Tu prueba GRATIS de 7 días en CareSync está activa",
            htmlContent: `
              <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:28px;border-radius:16px;">
                <h2 style="color:#38bdf8;margin-top:0;">¡Hola, ${nombre}!</h2>
                <p style="line-height:1.6;color:#cbd5e1;">
                  Tu solicitud de <strong>7 días gratis en CareSync</strong> quedó registrada para <strong>${plan}</strong> (origen: ${utm}).
                </p>
                <p style="line-height:1.6;color:#cbd5e1;">
                  Ingresa ahora mismo, crea tu cuenta con este correo (<strong>${email}</strong>) y empieza a organizar medicamentos, citas, signos vitales y documentos clínicos en un solo lugar:
                </p>
                <p style="text-align:center;margin:28px 0;">
                  <a href="https://caresync.paulossa1961.workers.dev" style="background:#0ea5e9;color:#082f49;font-weight:bold;padding:14px 26px;border-radius:10px;text-decoration:none;display:inline-block;">
                    Ingresar a CareSync ahora
                  </a>
                </p>
                <p style="font-size:13px;color:#94a3b8;border-top:1px solid #1e293b;padding-top:16px;">
                  Planes al finalizar tu prueba gratuita de 7 días:<br/>
                  • <strong>Plan Familiar</strong> (hasta 2 pacientes): $20.000 COP/mes<br/>
                  • <strong>Plan Cuidador-Enfermero</strong> (hasta 5 pacientes): $30.000 COP/mes<br/>
                  • <strong>Plan Premium</strong> (pacientes ilimitados): $50.000 COP/mes
                </p>
              </div>
            `,
          }),
        });

        return Response.json({ ok: true });
      } catch (err) {
        return Response.json(
          { ok: false, error: err instanceof Error ? err.message : "Error interno" },
          { status: 500 }
        );
      }
    }

    // 2. Consultar estado de suscripción y cupo de pacientes del hogar
    if (url.pathname === "/api/subscription" && request.method === "GET") {
      if (!hasSupabaseConfig(env)) {
        return Response.json(
          { ok: false, error: "Configuración de Supabase incompleta en el Worker." },
          { status: 500 }
        );
      }

      const householdId = (url.searchParams.get("household_id") || "").trim();
      if (!householdId) {
        return Response.json(
          { ok: false, error: "El parámetro household_id es obligatorio." },
          { status: 400 }
        );
      }

      const subRes = await sbRequest(
        env,
        `household_subscriptions?household_id=eq.${encodeURIComponent(householdId)}&select=*&limit=1`,
        { method: "GET" }
      );
      if (!subRes.ok) {
        return Response.json(
          { ok: false, error: "Error consultando suscripción." },
          { status: 502 }
        );
      }

      const rows = (await subRes.json()) as HouseholdSubscriptionRow[];
      const sub = rows[0] || null;
      const activePatients = await countActivePatients(env, householdId);
      const recommendedPlan = suggestedPlanForPatients(activePatients);

      return Response.json({
        ok: true,
        subscription: sub,
        active_patients: activePatients,
        recommended_plan: recommendedPlan,
      });
    }

    // 3. Reportar comprobante / referencia de pago mensual
    if (url.pathname === "/api/subscription/report-payment" && request.method === "POST") {
      if (!hasSupabaseConfig(env)) {
        return Response.json(
          { ok: false, error: "Configuración de Supabase incompleta en el Worker." },
          { status: 500 }
        );
      }

      try {
        const body = (await request.json()) as {
          household_id?: string;
          plan_code?: "familiar_20k" | "cuidador_30k" | "premium_50k";
          amount_cop?: number;
          payment_method?: string;
          payment_reference?: string;
          proof_url?: string;
          notes?: string;
        };

        const householdId = (body.household_id || "").trim();
        const planCode = body.plan_code || "familiar_20k";
        const planInfo = PLAN_CATALOG[planCode] || PLAN_CATALOG.familiar_20k;
        const amountCop = Number(body.amount_cop || planInfo.monthly_price_cop);
        const paymentMethod = (body.payment_method || "transferencia_nequi").trim();
        const paymentReference = (body.payment_reference || "").trim();
        const proofUrl = (body.proof_url || "").trim();
        const notes = (body.notes || "").trim();

        if (!householdId || !amountCop || amountCop <= 0) {
          return Response.json(
            { ok: false, error: "household_id y monto válido son obligatorios." },
            { status: 400 }
          );
        }

        const subRes = await sbRequest(
          env,
          `household_subscriptions?household_id=eq.${encodeURIComponent(householdId)}&select=id&limit=1`,
          { method: "GET" }
        );
        const subs = (await subRes.json()) as Array<{ id: string }>;
        if (!subs[0]) {
          return Response.json(
            { ok: false, error: "No se encontró suscripción para el hogar indicado." },
            { status: 404 }
          );
        }

        const insertRes = await sbRequest(env, `subscription_payments`, {
          method: "POST",
          body: JSON.stringify({
            subscription_id: subs[0].id,
            household_id: householdId,
            plan_code: planInfo.plan_code,
            amount_cop: amountCop,
            payment_method: paymentMethod,
            payment_reference: paymentReference || null,
            proof_url: proofUrl || null,
            status: "pending_verification",
            period_days: 30,
            notes: notes || null,
          }),
        });

        if (!insertRes.ok) {
          const detail = await insertRes.text();
          return Response.json(
            { ok: false, error: "No se pudo guardar el reporte de pago.", detail },
            { status: 502 }
          );
        }

        const created = await insertRes.json();
        return Response.json({ ok: true, payment: created[0] || created });
      } catch (err) {
        return Response.json(
          { ok: false, error: err instanceof Error ? err.message : "Error interno" },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  },

  async scheduled(_event: unknown, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }): Promise<void> {
    ctx.waitUntil(runDailySubscriptionControl(env));
  },
};
