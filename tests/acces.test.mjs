/* Droits payés et échéances : jetons, mains de Soirée, page mobile. Supabase est simulé, aucun réseau. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

Object.assign(process.env, { UNLOCK_SECRET: "secret-de-test", SUPABASE_URL: "http://supabase.test", SUPABASE_SERVICE_ROLE_KEY: "test" });
const SENS = ["Toucher", "Ouie", "Vue", "Odorat", "Gout"];
const cartes = Array.from({ length: 125 }, (_, i) => ({
  id: i + 1, niveau: ["Tendre", "Complice", "Audacieux"][i % 3], type: i % 2 ? "Action" : "Verite", sens_ou_zone: SENS[i % 5],
  texte: `Exemple ${i + 1}`, duree_sec: 0, suggestion_boutique: "", public_cible: i < 95 ? "duo" : "groupe"
}));
globalThis.fetch = async (url) => Response.json(String(url).includes("cartes_jeux") ? cartes : [{ id: 1, prix_jeu_eur: 1.5 }]);
console.warn = () => { /* la copie de secours Netlify n'existe pas ici */ };

const { signer, signerJusque, verifier } = await import("../netlify/lib/jetons.mjs");
const { HEURES_TELEPHONE, ouvrirAcces } = await import("../netlify/lib/acces.mjs");
const { default: soiree } = await import("../netlify/functions/soiree.mjs");
const { default: main } = await import("../netlify/functions/main-secrete.mjs");

const HEURE = 3600;
const maintenant = () => Math.floor(Date.now() / 1000);
const poster = (fonction, corps) => fonction(new Request("http://borne.test", { method: "POST", body: JSON.stringify(corps) }));
const proche = (fin, attendu) => assert.ok(Math.abs(fin / 1000 - attendu) <= 2, `échéance ${fin / 1000}, attendue ${attendu}`);

test("un achat ouvre la borne 3 h et le téléphone 24 h", () => {
  const acces = ouvrirAcces(cartes);
  proche(verifier(acces.jeton, "u").fin, maintenant() + 3 * HEURE);
  proche(verifier(acces.telephone, "d").fin, maintenant() + 24 * HEURE);
});

test("les mains données par un téléphone gardent exactement son échéance, même après plusieurs distributions", async () => {
  const fin = maintenant() + 2 * HEURE;
  const jeton = signerJusque("d", fin, "client");
  for (let tour = 0; tour < 3; tour++) {
    const res = await poster(soiree, { jeton, joueurs: 6, deja: [] });
    assert.equal(res.status, 200);
    const { mains } = await res.json();
    assert.equal(mains.length, 6);
    for (const m of mains) assert.equal(verifier(m, "s").fin, fin * 1000);
  }
});

test("distribuer ne rend aucun nouvel accès payé", async () => {
  const data = await (await poster(soiree, { jeton: signer("d", 5, "client"), joueurs: 3 })).json();
  assert.deepEqual(Object.keys(data).sort(), ["distribuees", "mains"]);
  for (const m of data.mains) assert.equal(verifier(m, "ud"), null);
});

test("les mains données par la borne s'éteignent avec l'accès payé, pas 24 h après la distribution", async (t) => {
  const depart = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: depart });
  const { jeton, telephone } = ouvrirAcces(cartes);
  t.mock.timers.setTime(depart + 2 * HEURE * 1000);
  const { mains } = await (await poster(soiree, { jeton, joueurs: 3 })).json();
  for (const m of mains) assert.equal(verifier(m, "s").fin, verifier(telephone, "d").fin);
});

test("un jeton de borne d'avant la V2 ne distribue jamais au-delà de sa propre durée", async () => {
  for (const ancien of ["client", "ab-zzzzzz", "zzzzzzzz"]) {
    const jeton = signer("u", 3, ancien);
    const { mains } = await (await poster(soiree, { jeton, joueurs: 3 })).json();
    for (const m of mains) assert.equal(verifier(m, "s").fin, verifier(jeton, "u").fin);
  }
});

test("sans accès payé valable, aucune distribution", async () => {
  const bon = signer("d", 5, "client");
  const [type, , ...reste] = bon.split(".");
  const main5 = signer("s", 5, "1-2-3-4-5");
  const refuses = { absent: undefined, perime: signer("d", -1, "client"), prolonge: [type, (maintenant() + 99 * HEURE).toString(36), ...reste].join("."), "main de Soirée": main5 };
  for (const [cas, jeton] of Object.entries(refuses)) assert.equal((await poster(soiree, { jeton, joueurs: 3 })).status, 403, cas);
});

test("la page mobile reçoit l'échéance du jeton et seulement les cartes de ce jeton", async () => {
  const fin = maintenant() + HEURE;
  const duo = await (await poster(main, { jeton: signerJusque("d", fin, "client") })).json();
  assert.equal(duo.fin, fin * 1000);
  assert.ok(duo.cartes.every((c) => c.id <= 95));
  const cinq = await (await poster(main, { jeton: signerJusque("s", fin, "100-101-102-103-104") })).json();
  assert.deepEqual(cinq.cartes.map((c) => c.id), [100, 101, 102, 103, 104]);
  assert.equal((await poster(main, { jeton: signer("u", 1, "client") })).status, 403);
});

test("l'écran annonce la même échéance que le serveur", () => {
  const Grimoire = new Function("Langue", "ecrire", `${readFileSync(new URL("../public/carte.js", import.meta.url), "utf8")}; return Grimoire;`)({ surChangement() {} }, () => {});
  const jeton = signer("d", 5, "client");
  assert.equal(Grimoire.echeance(jeton), verifier(jeton, "d").fin);
});

test("avant l'achat, l'écran annonce la durée vendue par le serveur, sans heure de fin", async () => {
  const { default: jeux } = await import("../netlify/functions/jeux.mjs");
  assert.equal((await (await jeux(new Request("http://borne.test"), {})).json()).heuresAcces, HEURES_TELEPHONE);
  const source = readFileSync(new URL("../public/jeux.js", import.meta.url), "utf8");
  const voile = /function tirerLeVoile[\s\S]*?\n  }/.exec(source)[0];
  assert.match(voile, /reglages\.heuresAcces/);
  assert.doesNotMatch(voile, /moment\(/);
});
