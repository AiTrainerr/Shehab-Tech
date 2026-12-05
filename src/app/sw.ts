/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist, NetworkOnly } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // Always fetch a page from the network: a cached HTML page keeps the old build's
    // Server Action IDs, and every action from it then fails after a deployment.
    {
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
});

serwist.addEventListeners();

self.addEventListener("push", (event: any) => {
  if (!event.data) return;

  let data: any = {};
  try {
    data = event.data.json();
  } catch {
    data = { title: "Shehab Tech", body: event.data.text() };
  }

  const options = {
    body: data.body,
    icon: data.icon || "/icon-192.png",
    badge: "/icon-192.png",
    vibrate: [80, 40, 80],
    data: {
      url: data.url || "/"
    },
    // A fresh tag per notification, so a second one is not silently folded into the
    // first. renotify makes the device alert again for each one instead of replacing
    // the previous notification quietly.
    tag: data.tag || `shehab-tech-${Date.now()}`,
    renotify: true,
    timestamp: Date.now(),
    silent: false
  };
  event.waitUntil(self.registration.showNotification(data.title || "Shehab Tech", options));
});

self.addEventListener("notificationclick", (event: any) => {
  event.notification.close();
  if (event.notification.data && event.notification.data.url) {
    event.waitUntil(
      self.clients.matchAll({ type: "window" }).then((clientList) => {
        for (const client of clientList) {
          if (client.url.includes(event.notification.data.url) && "focus" in client) {
            return (client as any).focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(event.notification.data.url);
        }
      })
    );
  }
});
