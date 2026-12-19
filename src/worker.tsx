interface AssetsFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsFetcher;
  BREVO_API_KEY: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_KEY?: string;
  VAPID_SUBJECT?: string; // ej. "mailto:noreply@artrsllc.com"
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

interface AppointmentReminderRow {
  id: string;
  patient_id: string;
  pathology_id: string | null;
  provider_id: string | null;
  title: string;
  scheduled_at: string;
  authorization_code: string | null;
  authorization_status: string;
  dietary_or_prep_instructions: string | null;
  status: string;
  notes: string | null;
  reminder_48h_sent_at: string | null;
}

interface PatientContactRow {
  id: string;
  household_id: string;
  full_name: string;
  email: string | null;
  whatsapp: string | null;
  eps_name: string;
}

interface ClinicalFormulaDocRow {
  id: string;
  title: string;
  document_date: string;
  storage_bucket: string;
  storage_path: string;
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

//Bloque nuevo para Web push
//Bloque nuevo para Web push
export interface PushSubscriptionRow {
  id: string;
  household_id?: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  is_active?: boolean;
}

export interface PushPayload {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  patient_name?: string;
  medication_log_id?: string;
  escalation_stage?: "T-15m" | "T+0" | "T+15m" | "T+30m";
}


interface MedicationLogPushRow {
  id: string;
  medication_id: string;
  patient_id: string;
  scheduled_for: string;
  status: string;
  escalation_status?: string | null;
}

interface MedicationAlertRow {
  id: string;
  pathology_id: string | null;
  medication_name: string;
  dosage: string | null;
  route: string | null;
  requires_alert_control: boolean | null;
}

type Bytes = Uint8Array<ArrayBuffer>;

function toBufBytes(input: ArrayBufferView | ArrayBuffer): Bytes {
  if (input instanceof ArrayBuffer) {
    const out = new Uint8Array(new ArrayBuffer(input.byteLength));
    out.set(new Uint8Array(input));
    return out;
  }
  const view = new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  const out = new Uint8Array(new ArrayBuffer(view.byteLength));
  out.set(view);
  return out;
}

function base64UrlToBytes(input: string): Bytes {
  const normalized = input.trim().replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function concatBytes(...arrays: Uint8Array[]): Bytes {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

function encodeAscii(str: string): Bytes {
  const bytes = new TextEncoder().encode(str);
  return toBufBytes(bytes);
}

async function importVapidPrivateKey(privateKeyB64Url: string, publicKeyB64Url: string): Promise<CryptoKey> {
  const cleanPriv = privateKeyB64Url.trim();
  if (cleanPriv.includes("BEGIN PRIVATE KEY")) {
    const pemBody = cleanPriv
      .replace(/-----BEGIN PRIVATE KEY-----/g, "")
      .replace(/-----END PRIVATE KEY-----/g, "")
      .replace(/\s+/g, "");
    const der = base64UrlToBytes(pemBody);
    return crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  }

  const pubBytes = base64UrlToBytes(publicKeyB64Url);
  const x = bytesToBase64Url(pubBytes.slice(1, 33));
  const y = bytesToBase64Url(pubBytes.slice(33, 65));
  const d = bytesToBase64Url(base64UrlToBytes(cleanPriv));

  return crypto.subtle.importKey(
    "jwk",
    { kty: "EC", crv: "P-256", x, y, d, ext: true },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
}

async function buildVapidHeaders(env: Env, endpoint: string): Promise<Record<string, string>> {
  const origin = new URL(endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;

  const headerB64 = bytesToBase64Url(encodeAscii(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payloadB64 = bytesToBase64Url(
    encodeAscii(JSON.stringify({ aud: origin, exp, sub: env.VAPID_SUBJECT }))
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const key = await importVapidPrivateKey(env.VAPID_PRIVATE_KEY!, env.VAPID_PUBLIC_KEY!);
  const sigBuffer = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    encodeAscii(signingInput)
  );
  const jwt = `${signingInput}.${bytesToBase64Url(toBufBytes(sigBuffer))}`;

  return {
    Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC_KEY!.trim()}`,
  };
}

async function hkdf(
  salt: Bytes,
  ikm: Bytes,
  info: Bytes,
  length: number
): Promise<Bytes> {
  const ikmKey = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info },
    ikmKey,
    length * 8
  );
  return toBufBytes(bits);
}

async function encryptWebPushPayload(sub: PushSubscriptionRow, payload: PushPayload): Promise<Bytes> {
  const clientPubBytes = base64UrlToBytes(sub.p256dh);
  const authSecret = base64UrlToBytes(sub.auth);
  const plaintext = encodeAscii(JSON.stringify(payload));

  const localKeyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"]
  );
  const localPubRaw = toBufBytes(await crypto.subtle.exportKey("raw", localKeyPair.publicKey));

  const clientPubKey = await crypto.subtle.importKey(
    "raw",
    clientPubBytes,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );
  const sharedSecret = toBufBytes(
    await crypto.subtle.deriveBits(
      { name: "ECDH", namedCurve: "P-256", public: clientPubKey } as EcdhKeyDeriveParams,
      localKeyPair.privateKey,
      256
    )
  );

  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));

  const authInfo = concatBytes(encodeAscii("WebPush: info\0"), clientPubBytes, localPubRaw);
  const prk = await hkdf(authSecret, sharedSecret, authInfo, 32);

  const cekInfo = encodeAscii("Content-Encoding: aes128gcm\0");
  const nonceInfo = encodeAscii("Content-Encoding: nonce\0");
  const cek = await hkdf(salt, prk, cekInfo, 16);
  const nonce = await hkdf(salt, prk, nonceInfo, 12);

  const paddedPlaintext = concatBytes(plaintext, new Uint8Array([2]));
  const aesKey = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const ciphertext = toBufBytes(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, paddedPlaintext)
  );

  const rs = 4096;
  const header = new Uint8Array(new ArrayBuffer(16 + 4 + 1 + localPubRaw.length));
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, rs, false);
  header[20] = localPubRaw.length;
  header.set(localPubRaw, 21);

  return concatBytes(header, ciphertext);
}

export async function sendWebPushBatch(
  env: Env,
  subs: PushSubscriptionRow[],
  payload: PushPayload,
  onDeadSubscription?: (id: string) => Promise<void>
): Promise<{ sent: number; failed: number; removed: number }> {
  let sent = 0;
  let failed = 0;
  let removed = 0;

  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
    return { sent: 0, failed: subs.length, removed: 0 };
  }

  for (const sub of subs) {
    try {
      const headers = await buildVapidHeaders(env, sub.endpoint);
      const encrypted = await encryptWebPushPayload(sub, payload);

      const res = await fetch(sub.endpoint, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/octet-stream",
          "Content-Encoding": "aes128gcm",
          TTL: "900",
          Urgency: "high",
        },
        body: encrypted.buffer,
      });

      if (res.status === 201 || res.status === 200) {
        sent++;
      } else if (res.status === 404 || res.status === 410) {
        removed++;
        if (onDeadSubscription) await onDeadSubscription(sub.id);
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }

  return { sent, failed, removed };
}

function resolveEscalationStage(diffMinutes: number): PushPayload["escalation_stage"] | null {
  if (diffMinutes >= -16 && diffMinutes <= -14) return "T-15m";
  if (diffMinutes >= -1 && diffMinutes <= 2) return "T+0";
  if (diffMinutes >= 14 && diffMinutes <= 16) return "T+15m";
  if (diffMinutes >= 29 && diffMinutes <= 32) return "T+30m";
  return null;
}

export async function runMedicationPushReminders(env: Env): Promise<number> {
  if (!hasSupabaseConfig(env) || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
    return 0;
  }

  const now = new Date();
  const windowStart = new Date(now.getTime() - 40 * 60 * 1000).toISOString();
  const windowEnd = new Date(now.getTime() + 25 * 60 * 1000).toISOString();

  const logsRes = await sbRequest(
    env,
    `medication_logs?status=eq.pending` +
      `&scheduled_for=gte.${encodeURIComponent(windowStart)}` +
      `&scheduled_for=lte.${encodeURIComponent(windowEnd)}` +
      `&select=id,medication_id,patient_id,scheduled_for,status,escalation_status&limit=100`,
    { method: "GET" }
  );
  if (!logsRes.ok) return 0;

  const logs = (await logsRes.json()) as MedicationLogPushRow[];
  let totalSent = 0;

  for (const log of logs) {
    const diffMinutes = (now.getTime() - new Date(log.scheduled_for).getTime()) / 60000;
    const stage = resolveEscalationStage(diffMinutes);
    if (!stage || log.escalation_status === stage) continue;
	//**INICIO
    const patRes = await sbRequest(
      env,
      `patients?id=eq.${encodeURIComponent(log.patient_id)}&select=household_id,full_name&limit=1`,
      { method: "GET" }
    );
    if (!patRes.ok) continue;
    const pats = (await patRes.json()) as Array<{ household_id: string; full_name?: string | null }>;
    const householdId = pats[0]?.household_id;
    const patientName = pats[0]?.full_name?.trim() || "Paciente";
    if (!householdId) continue;

    const medRes = await sbRequest(
      env,
      `medications?id=eq.${encodeURIComponent(log.medication_id)}&select=id,pathology_id,medication_name,dosage,route,requires_alert_control&limit=1`,
      { method: "GET" }
    );
    if (!medRes.ok) continue;
    const meds = (await medRes.json()) as MedicationAlertRow[];
    const med = meds[0];
    if (!med || med.requires_alert_control !== true) continue;

    let pathologyName: string | null = null;
    if (med.pathology_id) {
      const pathRes = await sbRequest(
        env,
        `patient_pathologies?id=eq.${encodeURIComponent(med.pathology_id)}&select=name&limit=1`,
        { method: "GET" }
      );
      if (pathRes.ok) {
        const pathRows = (await pathRes.json()) as Array<{ name?: string | null }>;
        pathologyName = pathRows[0]?.name?.trim() || null;
      }
    }

    const subsRes = await sbRequest(
      env,
      `push_subscriptions?household_id=eq.${encodeURIComponent(householdId)}&is_active=eq.true&select=id,household_id,endpoint,p256dh,auth,is_active`,
      { method: "GET" }
    );
    if (!subsRes.ok) continue;
    const subs = (await subsRes.json()) as PushSubscriptionRow[];
    if (subs.length === 0) continue;

    const localTime = new Date(log.scheduled_for).toLocaleTimeString("es-CO", {
      timeZone: "America/Bogota",
      hour: "2-digit",
      minute: "2-digit",
    });

    const doseLabel = med.dosage ? `Dosis: ${med.dosage}` : "Dosis: no especificada";
    const pathologyLabel = pathologyName ? `Patología: ${pathologyName}` : "Patología: general";

    const payload: PushPayload = {
      title: `CareSync · ${stage}`,
      body: `${patientName} · ${doseLabel} · ${localTime} · ${med.medication_name} · ${pathologyLabel}`,
      tag: `med-log-${log.id}`,
      url: "/",
      patient_name: patientName,
      medication_log_id: log.id,
      escalation_stage: stage,
    };
	//**FIN
    const result = await sendWebPushBatch(env, subs, payload, async (deadId) => {
      await sbRequest(env, `push_subscriptions?id=eq.${encodeURIComponent(deadId)}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: false, updated_at: now.toISOString() }),
      });
    });

    if (result.sent > 0) {
      totalSent += result.sent;
      await sbRequest(env, `medication_logs?id=eq.${encodeURIComponent(log.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          escalation_status: stage,
        }),
      });
    }
  }

  return totalSent;
}
//Termina Bloque nuevo para Web push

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

async function verifyHouseholdMembership(
  env: Env & { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string },
  request: Request,
  householdId: string
): Promise<{ ok: true; userId: string } | { ok: false; status: number; error: string }> {
  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!token) {
    return { ok: false, status: 401, error: "Token de autenticación requerido." };
  }

  const baseUrl = env.SUPABASE_URL.replace(/\/+$/, "");
  const userRes = await fetch(`${baseUrl}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!userRes.ok) {
    return { ok: false, status: 401, error: "Sesión inválida o expirada." };
  }

  const userData = (await userRes.json()) as { id?: string };
  if (!userData.id) {
    return { ok: false, status: 401, error: "No se pudo identificar el usuario." };
  }

  const memberRes = await sbRequest(
    env,
    `household_members?household_id=eq.${encodeURIComponent(householdId)}` +
      `&user_id=eq.${encodeURIComponent(userData.id)}` +
      `&is_active=eq.true&select=user_id,role&limit=1`,
    { method: "GET" }
  );

  if (!memberRes.ok) {
    return { ok: false, status: 502, error: "Error verificando membresía del hogar." };
  }

  const members = (await memberRes.json()) as Array<{ user_id: string; role: string }>;
  if (!members[0]) {
    return { ok: false, status: 403, error: "No perteneces a este hogar." };
  }

  return { ok: true, userId: userData.id };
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

async function getAdminEmailsForHousehold(
  env: Env & { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string },
  householdId: string
): Promise<string[]> {
  const membersRes = await sbRequest(
    env,
    `household_members?household_id=eq.${encodeURIComponent(householdId)}&role=eq.admin&is_active=eq.true&select=user_id`,
    { method: "GET" }
  );
  if (!membersRes.ok) return [];
  const members = (await membersRes.json()) as Array<{ user_id: string }>;
  const emails: string[] = [];

  for (const m of members) {
    if (!m.user_id) continue;
    const authRes = await fetch(
      `${env.SUPABASE_URL.replace(/\/+$/, "")}/auth/v1/admin/users/${encodeURIComponent(m.user_id)}`,
      {
        method: "GET",
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        },
      }
    );
    if (!authRes.ok) continue;
    const userData = (await authRes.json()) as { email?: string | null };
    if (userData.email) emails.push(userData.email.trim().toLowerCase());
  }

  return Array.from(new Set(emails));
}

async function createSignedFormulaUrl(
  env: Env & { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string },
  bucket: string,
  storagePath: string,
  expiresInSeconds = 259200 // 72 horas
): Promise<string | null> {
  const cleanBucket = encodeURIComponent(bucket);
  const cleanPath = storagePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  const res = await fetch(
    `${env.SUPABASE_URL.replace(/\/+$/, "")}/storage/v1/object/sign/${cleanBucket}/${cleanPath}`,
    {
      method: "POST",
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    }
  );

  if (!res.ok) {
    console.error("Error generando signed URL:", await res.text());
    return null;
  }

  const data = (await res.json()) as { signedURL?: string; signedUrl?: string };
  const relativeOrFull = data.signedURL || data.signedUrl || "";
  if (!relativeOrFull) return null;

  if (relativeOrFull.startsWith("http")) return relativeOrFull;
  const normalizedPath = relativeOrFull.startsWith("/storage/v1")
    ? relativeOrFull
    : `/storage/v1${relativeOrFull.startsWith("/") ? "" : "/"}${relativeOrFull}`;
  return `${env.SUPABASE_URL.replace(/\/+$/, "")}${normalizedPath}`;
}

async function findLatestFormulaForAppointment(
  env: Env & { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string },
  patientId: string,
  pathologyId: string | null
): Promise<ClinicalFormulaDocRow | null> {
  const baseQuery =
    `clinical_records_and_documents?patient_id=eq.${encodeURIComponent(patientId)}` +
    `&category=eq.formula_medica&is_archived=eq.false` +
    (pathologyId ? `&pathology_id=eq.${encodeURIComponent(pathologyId)}` : "") +
    `&order=document_date.desc,created_at.desc&limit=1` +
    `&select=id,title,document_date,storage_bucket,storage_path`;

  const res = await sbRequest(env, baseQuery, { method: "GET" });
  if (!res.ok) {
    console.error("Error buscando última fórmula médica:", await res.text());
    return null;
  }

  const rows = (await res.json()) as ClinicalFormulaDocRow[];
  return rows[0] || null;
}

export async function runAppointmentReminders48h(env: Env): Promise<number> {
  if (!hasSupabaseConfig(env) || !env.BREVO_API_KEY) {
    console.warn("Falta configuración de Supabase o BREVO_API_KEY para recordatorios.");
    return 0;
  }

  const now = new Date();
  const in48HoursIso = new Date(now.getTime() + 48 * 3600 * 1000).toISOString();
  const nowIso = now.toISOString();

  const query =
    `appointments_and_authorizations?event_type=eq.cita_medica` +
    `&status=in.(programada,confirmada)` +
    `&reminder_48h_sent_at=is.null` +
    `&scheduled_at=gte.${encodeURIComponent(nowIso)}` +
    `&scheduled_at=lte.${encodeURIComponent(in48HoursIso)}` +
    `&order=scheduled_at.asc&limit=50` +
    `&select=id,patient_id,pathology_id,provider_id,title,scheduled_at,authorization_code,authorization_status,dietary_or_prep_instructions,status,notes,reminder_48h_sent_at`;

  const apptsRes = await sbRequest(env, query, { method: "GET" });
  if (!apptsRes.ok) {
    console.error("Error consultando citas próximas:", await apptsRes.text());
    return 0;
  }

  const appts = (await apptsRes.json()) as AppointmentReminderRow[];
  let sentCount = 0;

  for (const appt of appts) {
    const patRes = await sbRequest(
      env,
      `patients?id=eq.${encodeURIComponent(appt.patient_id)}&select=id,household_id,full_name,email,whatsapp,eps_name&limit=1`,
      { method: "GET" }
    );
    if (!patRes.ok) continue;
    const patients = (await patRes.json()) as PatientContactRow[];
    const patient = patients[0];
    if (!patient) continue;

    const adminEmails = await getAdminEmailsForHousehold(env, patient.household_id);
    const recipientsSet = new Set<string>(adminEmails);
    if (patient.email) {
      recipientsSet.add(patient.email.trim().toLowerCase());
    }
    const recipients = Array.from(recipientsSet).map((email) => ({ email }));
    if (recipients.length === 0) continue;

    let pathologyName: string | null = null;
    if (appt.pathology_id) {
      const pathRes = await sbRequest(
        env,
        `patient_pathologies?id=eq.${encodeURIComponent(appt.pathology_id)}&select=name&limit=1`,
        { method: "GET" }
      );
      if (pathRes.ok) {
        const pathRows = (await pathRes.json()) as Array<{ name: string }>;
        pathologyName = pathRows[0]?.name || null;
      }
    }

    let providerName: string | null = null;
    if (appt.provider_id) {
      const provRes = await sbRequest(
        env,
        `service_providers?id=eq.${encodeURIComponent(appt.provider_id)}&select=name,address,city&limit=1`,
        { method: "GET" }
      );
      if (provRes.ok) {
        const provRows = (await provRes.json()) as Array<{
          name: string;
          address: string | null;
          city: string | null;
        }>;
        const p = provRows[0];
        if (p) {
          providerName = [p.name, p.address, p.city].filter(Boolean).join(" · ");
        }
      }
    }

    const formulaDoc = await findLatestFormulaForAppointment(
      env,
      appt.patient_id,
      appt.pathology_id
    );
    const signedFormulaUrl = formulaDoc
      ? await createSignedFormulaUrl(env, formulaDoc.storage_bucket, formulaDoc.storage_path, 259200)
      : null;

    const formattedDate = new Date(appt.scheduled_at).toLocaleString("es-CO", {
      timeZone: "America/Bogota",
      dateStyle: "full",
      timeStyle: "short",
    });

    const formulaBlockHtml = formulaDoc && signedFormulaUrl
      ? `
        <div style="margin:20px 0;padding:16px;background:#1e293b;border-left:4px solid #38bdf8;border-radius:10px;">
          <p style="margin:0 0 6px 0;font-weight:bold;color:#f8fafc;">Última fórmula médica registrada</p>
          <p style="margin:0 0 12px 0;font-size:14px;color:#cbd5e1;">
            Documento: <strong>${formulaDoc.title}</strong> (Fecha: ${formulaDoc.document_date})
          </p>
          <a href="${signedFormulaUrl}" target="_blank" rel="noopener noreferrer" style="background:#0ea5e9;color:#082f49;font-weight:bold;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block;">
            Ver última fórmula médica (válido por 72 h)
          </a>
        </div>
      `
      : `
        <p style="font-size:13px;color:#94a3b8;">
          <em>No se encontró una fórmula médica cargada en la bóveda para esta patología/cita.</em>
        </p>
      `;

    const brevoRes = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: "CareSync · Cuidado Familiar", email: "noreply@artrsllc.com" },
        to: recipients,
        subject: `Recordatorio de cita (${formattedDate}) — ${patient.full_name}`,
        htmlContent: `
          <div style="font-family:Arial,sans-serif;max-width:580px;margin:0 auto;background:#0f172a;color:#f8fafc;padding:28px;border-radius:16px;">
            <h2 style="color:#38bdf8;margin-top:0;">Recordatorio de cita médica</h2>
            <p style="line-height:1.6;color:#cbd5e1;">
              Hola, te recordamos la próxima cita programada para <strong>${patient.full_name}</strong>:
            </p>
            <ul style="line-height:1.7;color:#e2e8f0;padding-left:18px;">
              <li><strong>Cita:</strong> ${appt.title}</li>
              <li><strong>Fecha y hora:</strong> ${formattedDate}</li>
              <li><strong>EPS:</strong> ${patient.eps_name}</li>
              ${pathologyName ? `<li><strong>Patología asociada:</strong> ${pathologyName}</li>` : ""}
              ${providerName ? `<li><strong>Prestador / Lugar:</strong> ${providerName}</li>` : ""}
              <li><strong>Estado autorización:</strong> ${appt.authorization_status}${appt.authorization_code ? ` (Código: ${appt.authorization_code})` : ""}</li>
              ${appt.dietary_or_prep_instructions ? `<li><strong>Preparación previa:</strong> ${appt.dietary_or_prep_instructions}</li>` : ""}
              ${appt.notes ? `<li><strong>Notas:</strong> ${appt.notes}</li>` : ""}
            </ul>
            ${formulaBlockHtml}
            <p style="font-size:12px;color:#94a3b8;border-top:1px solid #1e293b;padding-top:14px;margin-top:20px;">
              Enviado automáticamente por CareSync.
            </p>
          </div>
        `,
      }),
    });

    if (brevoRes.ok) {
      await sbRequest(
        env,
        `appointments_and_authorizations?id=eq.${encodeURIComponent(appt.id)}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            reminder_48h_sent_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }),
        }
      );
      sentCount += 1;
    } else {
      console.error("Error enviando correo de recordatorio vía Brevo:", await brevoRes.text());
    }
  }

  return sentCount;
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

      const membership = await verifyHouseholdMembership(env, request, householdId);
      if (!membership.ok) {
        return Response.json(
          { ok: false, error: membership.error },
          { status: membership.status }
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

        const membership = await verifyHouseholdMembership(env, request, householdId);
        if (!membership.ok) {
          return Response.json(
            { ok: false, error: membership.error },
            { status: membership.status }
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

    // 4. Invitar / vincular miembro al hogar por correo (resuelve UUID automáticamente)
    if (url.pathname === "/api/members/invite" && request.method === "POST") {
      if (!hasSupabaseConfig(env)) {
        return Response.json(
          { ok: false, error: "Configuración de Supabase incompleta en el Worker." },
          { status: 500 }
        );
      }

      try {
        const body = (await request.json()) as {
          household_id?: string;
          full_name?: string;
          email?: string;
          password?: string;
          whatsapp?: string;
          role?: "admin" | "caregiver" | "viewer";
        };

        const householdId = (body.household_id || "").trim();
        const fullName = (body.full_name || "").trim();
        const email = (body.email || "").trim().toLowerCase();
        const password = (body.password || "").trim();
        const rawWhatsapp = (body.whatsapp || "").replace(/\s+/g, "").trim();
        const whatsapp = /^3\d{9}$/.test(rawWhatsapp) ? `+57${rawWhatsapp}` : rawWhatsapp;
        const role = body.role || "caregiver";

        if (!householdId || !fullName || !email || !password) {
          return Response.json(
            { ok: false, error: "Hogar, nombre, correo y contraseña son obligatorios." },
            { status: 400 }
          );
        }

        if (password.length < 6) {
          return Response.json(
            { ok: false, error: "La contraseña debe tener al menos 6 caracteres." },
            { status: 400 }
          );
        }

        const membership = await verifyHouseholdMembership(env, request, householdId);
        if (!membership.ok) {
          return Response.json(
            { ok: false, error: membership.error },
            { status: membership.status }
          );
        }

        const baseUrl = env.SUPABASE_URL.replace(/\/+$/, "");
        let targetUserId: string | null = null;
        let createdNew = false;

        // 1) Crear usuario directamente en Supabase Auth con correo confirmado y contraseña
        const createRes = await fetch(`${baseUrl}/auth/v1/admin/users`, {
          method: "POST",
          headers: {
            apikey: env.SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email,
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName, whatsapp },
          }),
        });

        if (createRes.ok) {
          const createData = (await createRes.json()) as { id?: string; user?: { id?: string } };
          targetUserId = createData.id || createData.user?.id || null;
          createdNew = true;
        } else {
          // 2) Si ya existe el usuario, buscar su UUID
          const listRes = await fetch(`${baseUrl}/auth/v1/admin/users?page=1&per_page=1000`, {
            method: "GET",
            headers: {
              apikey: env.SUPABASE_SERVICE_ROLE_KEY,
              Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
            },
          });

          if (listRes.ok) {
            const listData = (await listRes.json()) as {
              users?: Array<{ id: string; email?: string }>;
            };
            const found = (listData.users || []).find(
              (u) => (u.email || "").trim().toLowerCase() === email
            );
            targetUserId = found?.id || null;
          }
        }

        if (!targetUserId) {
          return Response.json(
            { ok: false, error: "No se pudo crear ni encontrar el usuario en Supabase Auth." },
            { status: 502 }
          );
        }

        // 3) Vincular en household_members (UUID automático + rol)
        const memberPayload: Record<string, unknown> = {
          household_id: householdId,
          user_id: targetUserId,
          full_name: fullName,
          role,
          is_active: true,
        };
        if (whatsapp) {
          memberPayload.whatsapp = whatsapp;
        }

        const upsertRes = await sbRequest(
          env,
          "household_members?on_conflict=household_id,user_id",
          {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates,return=representation" },
            body: JSON.stringify(memberPayload),
          }
        );

        if (!upsertRes.ok) {
          const detail = await upsertRes.text();
          return Response.json(
            { ok: false, error: "No se pudo guardar el miembro en el hogar.", detail },
            { status: 502 }
          );
        }

        return Response.json({
          ok: true,
          invited: createdNew,
          user_id: targetUserId,
        });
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
    ctx.waitUntil(
      Promise.all([
        runDailySubscriptionControl(env),
        runAppointmentReminders48h(env),
        runMedicationPushReminders(env),
      ])
    );
  },
};