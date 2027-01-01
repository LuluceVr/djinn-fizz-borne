/* Dictée, adresse et langue des pages serveur. Aucun réseau : OpenAI et Supabase sont remplacés. */
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

const vraiFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = vraiFetch; });
process.env.OPENAI_API_KEY = "cle-de-test";
process.env.SUPABASE_URL = "http://supabase.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "cle-de-test";
const { default: ecoute } = await import("../netlify/functions/ecoute.mjs");
const { default: merci } = await import("../netlify/functions/merci.mjs");

const dicter = (body, type = "audio/webm;codecs=opus", langue = "fr") =>
  ecoute(new Request(`http://borne.test/api/ecoute?langue=${langue}`, { method: "POST", headers: { "Content-Type": type }, body }));

test("la dictée n'envoie à OpenAI qu'un son court, d'un format connu", async () => {
  let appels = 0;
  globalThis.fetch = async (url) => { if (String(url).includes("openai")) appels++; return Response.json({ text: " Bonsoir " }); };
  assert.equal((await dicter("x", "text/plain")).status, 415);
  assert.equal((await dicter("")).status, 400);
  assert.equal((await dicter(new Uint8Array(1_500_001))).status, 413);
  assert.equal(appels, 0);
  assert.deepEqual(await (await dicter("son")).json(), { texte: "Bonsoir" });
  assert.equal(appels, 1);
});

test("le vocabulaire récité sur un silence n'est pas pris pour une demande", async () => {
  let envoye;
  globalThis.fetch = async (url, { body }) => { if (!String(url).includes("openai")) return new Response("", { status: 500 }); envoye = body.get("prompt"); return Response.json({ text: envoye.replace(":", ",").replaceAll(" ", "-") }); };
  assert.deepEqual(await (await dicter("son", "audio/mp4", "es")).json(), { texte: "" });
  assert.match(envoye, /aceite de masaje/);
});

test("une panne d'OpenAI ne renvoie aucun détail technique", async () => {
  globalThis.fetch = async () => new Response("cle-de-test", { status: 401 });
  const res = await dicter("son");
  assert.equal(res.status, 502);
  assert.doesNotMatch(await res.text(), /cle|401/);
});

test("adresse et horaires : valeurs du code, puis colonnes Supabase, et l'écran tient sans base", async () => {
  let reglages = null;
  globalThis.fetch = async () => new Response("", { status: 500 });
  const { pourLaBorne } = await import("../netlify/lib/reglages.mjs");
  const { default: boutique } = await import("../netlify/functions/boutique.mjs");
  const coordonnees = async () => { const { adresse, horaires } = reglages ? pourLaBorne(reglages) : await (await boutique()).json(); return { adresse, horaires }; };
  assert.deepEqual(await coordonnees(), {
    adresse: "76, rue Saint-Denis, 75001 Paris",
    horaires: { fr: "7j/7, de 10 h à 2 h", en: "Open daily, 10 am to 2 am", es: "Todos los días, de 10:00 a 2:00" }
  });
  reglages = { adresse: "1, place d'Essai", horaires: "Le lundi", horaires_en: "", horaires_es: "El lunes" };
  assert.deepEqual(await coordonnees(), { adresse: "1, place d'Essai", horaires: { fr: "Le lundi", en: "Le lundi", es: "El lunes" } });
});

test("la page de retour de paiement parle la langue choisie sur la borne", async () => {
  const page = async (l) => (await merci(new Request(`http://borne.test/merci?p=faux&l=${l}`), { deploy: { context: "dev" } })).text();
  assert.match(await page("es"), /<html lang="es"/);
  assert.match(await page("en"), /<html lang="en"/);
  assert.match(await page("zz"), /<html lang="fr"/);
});
