const CACHE_NAME = "morning-dashboard-v12";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./assets/george-bus.png",
  "./assets/weather-8/peppa/sunny.png",
  "./assets/weather-8/peppa/partly-sunny.png",
  "./assets/weather-8/peppa/cloudy.png",
  "./assets/weather-8/peppa/overcast.png",
  "./assets/weather-8/peppa/rain.png",
  "./assets/weather-8/peppa/thunderstorm.png",
  "./assets/weather-8/peppa/windy.png",
  "./assets/weather-8/peppa/foggy.png",
  "./assets/weather-8/backgrounds/sunny.png",
  "./assets/weather-8/backgrounds/partly-sunny.png",
  "./assets/weather-8/backgrounds/cloudy.png",
  "./assets/weather-8/backgrounds/overcast.png",
  "./assets/weather-8/backgrounds/rain.png",
  "./assets/weather-8/backgrounds/thunderstorm.png",
  "./assets/weather-8/backgrounds/windy.png",
  "./assets/weather-8/backgrounds/foggy.png",
  "./assets/hko-warnings/thunderstorm.gif",
  "./assets/hko-warnings/monsoon.gif",
  "./assets/hko-warnings/rain-amber.gif",
  "./assets/hko-warnings/rain-red.gif",
  "./assets/hko-warnings/rain-black.gif",
  "./assets/hko-warnings/hot.gif",
  "./assets/hko-warnings/cold.gif",
  "./assets/hko-warnings/frost.gif",
  "./assets/hko-warnings/flood.gif",
  "./assets/hko-warnings/landslip.gif",
  "./assets/hko-warnings/tc1.gif",
  "./assets/hko-warnings/tc3.gif",
  "./assets/hko-warnings/tc8ne.gif",
  "./assets/hko-warnings/tc8nw.gif",
  "./assets/hko-warnings/tc8se.gif",
  "./assets/hko-warnings/tc8sw.gif",
  "./assets/hko-warnings/tc9.gif",
  "./assets/hko-warnings/tc10.gif",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || !event.request.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then((cached) => cached || caches.match("./"))),
  );
});
