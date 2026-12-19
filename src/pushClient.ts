import { supabase } from "./lib/supabase"; // ajusta la ruta si tu cliente está en otro archivo

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export type PushDeviceStatus =
  | "unsupported"
  | "denied"
  | "enabled"
  | "disabled";

export async function getPushDeviceStatus(
  householdId: string | null,
  userId: string | null
): Promise<PushDeviceStatus> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }

  if (Notification.permission === "denied") {
    return "denied";
  }

  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub || !householdId || !userId) return "disabled";

  const { data } = await supabase
    .from("push_subscriptions")
    .select("is_active")
    .eq("household_id", householdId)
    .eq("user_id", userId)
    .eq("endpoint", sub.endpoint)
    .maybeSingle();

  return data?.is_active ? "enabled" : "disabled";
}

export async function enableCareSyncPush(params: {
  householdId: string;
  userId: string;
  vapidPublicKey: string;
}): Promise<{ ok: boolean; message: string }> {
  const { householdId, userId, vapidPublicKey } = params;

  if (!vapidPublicKey) {
    return { ok: false, message: "Falta configurar VITE_VAPID_PUBLIC_KEY." };
  }

  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return {
      ok: false,
      message: "Este navegador no soporta Web Push (en iPhone instala la app en pantalla de inicio).",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      message: "Permiso de notificaciones denegado en este dispositivo.",
    };
  }

  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ||
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
    }));

  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh || "";
  const auth = json.keys?.auth || "";

  if (!subscription.endpoint || !p256dh || !auth) {
    return { ok: false, message: "No se pudieron obtener las llaves del dispositivo." };
  }

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      household_id: householdId,
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh,
      auth,
      user_agent: navigator.userAgent.slice(0, 250),
      is_active: true,
    },
    { onConflict: "endpoint" }
  );

  if (error) {
    return { ok: false, message: `Error guardando dispositivo: ${error.message}` };
  }

  return { ok: true, message: "Avisos activados en este dispositivo para CareSync." };
}

export async function disableCareSyncPush(params: {
  householdId: string;
  userId: string;
}): Promise<{ ok: boolean; message: string }> {
  const reg = await navigator.serviceWorker.getRegistration("/sw.js");
  const sub = await reg?.pushManager.getSubscription();

  if (sub) {
    await supabase
      .from("push_subscriptions")
      .update({ is_active: false })
      .eq("household_id", params.householdId)
      .eq("user_id", params.userId)
      .eq("endpoint", sub.endpoint);

    await sub.unsubscribe().catch(() => {});
  }

  return { ok: true, message: "Avisos desactivados en este dispositivo." };
}