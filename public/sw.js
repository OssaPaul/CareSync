self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "CareSync", body: event.data.text() };
  }

  const title = payload.title || "CareSync · Alerta de medicamento";
  const options = {
    body: payload.body || "Tienes una toma pendiente por confirmar.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: payload.tag || "caresync-med-alert",
    renotify: true,
    requireInteraction: true,
    data: {
      url: payload.url || "/",
      logId: payload.logId || null,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});