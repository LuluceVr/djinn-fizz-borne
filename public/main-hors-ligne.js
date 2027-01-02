/* Garde la page mobile (et elle seule) sur le téléphone : elle se rouvre sans réseau. Les cartes n'y sont pas :
   elles sont dans la mémoire de la page, effacées à leur échéance. */
const RESERVE = "djinn-main-v6";
const PAGE = "/main.html";
const FICHIERS = [PAGE, "/main.css", "/carte.css", "/soiree.css", "/main.js", "/soiree.js", "/traductions.js", "/langue.js", "/carte.js", "/qr.js", "/vendor/qrcode-generator-2.0.4.js", "/fonts/lora.woff2",
  "/images/grimoire.svg", "/images/cartes/dos.svg", "/images/cartes/embleme.webp", "/images/cartes/tendre.svg", "/images/cartes/complice.svg", "/images/cartes/audacieux.svg",
  "/images/a2i-lettres.svg", "/images/a2i.svg", "/images/portrait-animateur.jpg"];

/* Une réponse issue d'une redirection serait refusée à l'ouverture de la page : on en garde une copie simple */
const simple = async (res) => (res.redirected ? new Response(await res.blob(), { headers: { "Content-Type": res.headers.get("Content-Type") } }) : res);

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(RESERVE).then((c) => Promise.all(FICHIERS.map(async (f) => {
    const res = await fetch(f, { cache: "reload" });
    if (!res.ok) throw new Error(`${f} : ${res.status}`);
    await c.put(f, await simple(res));
  }))));
});
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const nom of await caches.keys()) if (nom.startsWith("djinn-main-") && nom !== RESERVE) await caches.delete(nom);
  await self.clients.claim();
})()));

self.addEventListener("fetch", (e) => {
  const { pathname, origin } = new URL(e.request.url);
  if (e.request.method !== "GET" || origin !== location.origin) return;
  const cle = e.request.mode === "navigate" ? PAGE : pathname;
  if (!FICHIERS.includes(cle)) return;
  /* Le réseau d'abord, pour recevoir les mises à jour ; la copie du téléphone sinon */
  e.respondWith((async () => {
    const reserve = await caches.open(RESERVE);
    try {
      const res = await fetch(e.request);
      if (res.ok) e.waitUntil(simple(res.clone()).then((copie) => reserve.put(cle, copie)));
      if (res.ok || res.type === "opaqueredirect") return res;
    } catch { /* hors ligne */ }
    return (await reserve.match(cle)) || Response.error();
  })());
});
