/* Droits payés et échéances : jetons, formules, tirages, mains de Soirée, page mobile. Supabase est simulé, aucun réseau. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { fauxSupabase, stockage } from "./outils/serveur.mjs";

Object.assign(process.env, { UNLOCK_SECRET: "secret-de-test", SUPABASE_URL: "http://supabase.test", SUPABASE_SERVICE_ROLE_KEY: "test" });
const SENS = ["Toucher", "Ouie", "Vue", "Odorat", "Gout"];
const carte = (i, autres) => ({
  id: i + 1, niveau: ["Tendre", "Complice", "Audacieux"][i % 3], type: i % 2 ? "Action" : "Verite", sens_ou_zone: SENS[i % 5],
  texte: `Exemple ${i + 1}`, duree_sec: 0, suggestion_boutique: "", public_cible: i < 95 ? "duo" : "groupe", ...autres
});
const cartes = [
  ...Array.from({ length: 125 }, (_, i) => carte(i)),
  ...Array.from({ length: 10 }, (_, i) => carte(200 + i, { paquet: "Noces", public_cible: "duo", niveau: "Tendre", telephone_seul: i === 0, active: i !== 1 }))
];
const { FORMULES, JEUX, prix } = await import("../netlify/lib/catalogue.mjs");
const noces = { ...JEUX[0], id: 5, mecanique: "pioche", titre: "Nuit de noces", reglages: {}, paquet: "Noces", ordre: 5 };
const offert = { ...noces, id: 6, titre: "Amuse-bouche", gratuit: true, ordre: 6 };
const masque = { ...noces, id: 7, titre: "En préparation", actif: false };
const formules = [
  FORMULES[0],
  { ...FORMULES[0], id: 2, titre: "Nuit de noces", jeux: [5], prix_eur: 2, prix_ttc: false, taux_tva_id: 2, heures: 48, ordre: 2 },
  { ...FORMULES[0], id: 3, titre: "Retirée", jeux: [5], actif: false, ordre: 3 }
];
const base = fauxSupabase({ cartes, jeux: [...JEUX, noces, offert, masque], formules, reglages: { tours_gratuits: 3, code_caisse: "804271", code_caisse_actif: true } });
const blobs = await stockage(); /* compteur d'essais du code caisse */
after(() => blobs.stop());
const vraiFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => (String(url?.url || url).includes("127.0.0.1") ? vraiFetch(url, options) : base.repondre(url, options));

const { signer, signerJusque, verifier } = await import("../netlify/lib/jetons.mjs");
const { droits, ecrirePaiement, lireAchat, lirePaiement, nouvelAchat, ouvrirAcces } = await import("../netlify/lib/acces.mjs");
const { default: soiree } = await import("../netlify/functions/soiree.mjs");
const { default: main } = await import("../netlify/functions/main-secrete.mjs");
const { default: tirage } = await import("../netlify/functions/tirage.mjs");
const { default: jeux } = await import("../netlify/functions/jeux.mjs");

const HEURE = 3600;
const maintenant = () => Math.floor(Date.now() / 1000);
const poster = (fonction, corps) => fonction(new Request("http://borne.test", { method: "POST", body: JSON.stringify(corps) }));
const proche = (fin, attendu) => assert.ok(Math.abs(fin / 1000 - attendu) <= 2, `échéance ${fin / 1000}, attendue ${attendu}`);
const acheter = (formule = formules[0]) => ouvrirAcces(lireAchat(nouvelAchat(formule)));

test("un achat ouvre la borne 3 h, et le téléphone pour la durée de la formule", () => {
  for (const f of formules) {
    const acces = acheter(f);
    proche(verifier(acces.jeton, "u").fin, maintenant() + 3 * HEURE);
    proche(verifier(acces.telephone, "d").fin, maintenant() + f.heures * HEURE);
    for (const [jeton, type] of [[acces.jeton, "u"], [acces.telephone, "d"]]) {
      const { formule, jeux: ouverts } = droits(verifier(jeton, type));
      assert.deepEqual([formule, ouverts], [f.id, f.jeux]);
    }
  }
});

test("à chaque tirage, le serveur ne sert que les jeux de la formule inscrite dans le jeton", async () => {
  const quatre = acheter().jeton, nuit = acheter(formules[1]).jeton;
  const statut = async (jeton, jeu) => (await poster(tirage, { jeton, jeu })).status;
  assert.equal(await statut(quatre, 1), 200);
  assert.equal(await statut(quatre, 5), 403);
  assert.equal(await statut(nuit, 5), 200);
  assert.equal(await statut(nuit, 1), 403);
  assert.equal(await statut(undefined, 1), 403);
  assert.equal(await statut(undefined, 6), 200, "jeu offert, sans jeton");
  assert.equal(await statut(undefined, 7), 403, "jeu masqué");
  assert.equal(await statut(acheter().telephone, 1), 403, "le jeton du téléphone ne tire pas sur la borne");
  const falsifie = quatre.replace("-1-1_2_3_4", "-2-5");
  assert.notEqual(falsifie, quatre);
  assert.equal(await statut(falsifie, 5), 403);
  /* Formule inconnue de la base, pourtant bien signée */
  assert.equal(await statut(signer("u", 3, `abcdefabcdef-${(maintenant() + HEURE).toString(36)}-99-1_2`), 1), 403);
});

test("un tirage ne rend qu'une carte permise sur la borne, jamais deux fois avant la fin de la pile", async () => {
  const { jeton } = acheter(formules[1]);
  const deja = [];
  for (let i = 0; i < 8; i++) {
    const { carte: c, oubliees } = await (await poster(tirage, { jeton, jeu: 5, deja, derniere: deja.at(-1) })).json();
    assert.ok(c.id > 202 && !deja.includes(c.id), `carte ${c.id}`); /* 201 : téléphone seulement ; 202 : masquée */
    assert.deepEqual(oubliees, []);
    deja.push(c.id);
  }
  const suite = await (await poster(tirage, { jeton, jeu: 5, deja, derniere: deja.at(-1) })).json();
  assert.equal(suite.oubliees.length, 8);
  assert.notEqual(suite.carte.id, deja.at(-1));
  const { jeton: tout } = acheter();
  for (let i = 0; i < 40; i++) assert.notEqual((await (await poster(tirage, { jeton: tout, jeu: 1 })).json()).carte.niveau, "Audacieux");
  const action = await (await poster(tirage, { jeton: tout, jeu: 2, criteres: { type: "Action" } })).json();
  assert.equal(action.carte.type, "Action");
});

test("un paiement ouvre la formule demandée, même si elle change ou disparaît de la vente ensuite", () => {
  const achat = nouvelAchat(formules[1]);
  for (const type of ["p", "t", "l"]) {
    const lu = lirePaiement(verifier(signer(type, 1, ecrirePaiement("ref_A-12--x", 211, achat)), type), type);
    assert.deepEqual([lu.reference, lu.centimes, lu.achat.formule, lu.achat.jeux], ["ref_A-12--x", 211, 2, [5]]);
  }
  /* Paiement commencé sur l'ancienne version : les quatre jeux, 24 h */
  const ancien = lirePaiement({ contenu: "ref_A_150", fin: 0 }, "p");
  assert.deepEqual([ancien.reference, ancien.centimes, ancien.achat.jeux], ["ref_A", 150, [1, 2, 3, 4]]);
});

test("le code caisse ouvre la formule choisie, pas une formule retirée de la vente", async () => {
  const { default: deverrouiller } = await import("../netlify/functions/deverrouiller.mjs");
  const ouvrir = (formule) => deverrouiller(new Request("http://borne.test", { method: "POST", body: JSON.stringify({ code: "804271", formule }) }), { ip: "1.1.1.1" });
  assert.deepEqual((await (await ouvrir(2)).json()).jeux, [5]);
  assert.equal((await ouvrir(3)).status, 404);
  assert.equal((await ouvrir(99)).status, 404);
});

test("prix : TTC ou HT, au centime, avec le taux de la formule", () => {
  assert.deepEqual(prix({ prix_eur: 1.5, prix_ttc: true }, { taux: 20 }), { ttc: 150, ht: 125, tva: 25, taux: 20 });
  assert.deepEqual(prix({ prix_eur: 2, prix_ttc: false }, { taux: 5.5 }), { ttc: 211, ht: 200, tva: 11, taux: 5.5 });
  assert.deepEqual(prix({ prix_eur: 9.99, prix_ttc: false }, { taux: 20 }), { ttc: 1199, ht: 999, tva: 200, taux: 20 });
});

test("la borne reçoit les jeux visibles, les formules en vente et leur durée, et seulement quelques cartes", async () => {
  const data = await (await jeux(new Request("http://borne.test"), {})).json();
  assert.deepEqual(data.jeux.map((j) => j.id), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(data.formules.map(({ id, prix: p, heures }) => [id, p, heures]), [[1, 1.5, 24], [2, 2.11, 48]]);
  assert.ok(data.cartes.length <= 20 && data.cartes.every((c) => c.niveau !== "Audacieux" && c.id !== 201 && c.id !== 202));
  const source = readFileSync(new URL("../public/jeux.js", import.meta.url), "utf8");
  const voile = /function peindreVoile[\s\S]*?\n {2}}/.exec(source)[0];
  assert.match(voile, /f\.heures/);
  assert.doesNotMatch(voile, /moment\(/, "avant l'achat, aucune heure de fin");
});

test("les mains données par un téléphone gardent exactement son échéance, même après plusieurs distributions", async () => {
  const fin = maintenant() + 2 * HEURE;
  for (const contenu of ["client", "abcdefabcdef-1-1_2_3_4"]) for (let tour = 0; tour < 3; tour++) {
    const res = await poster(soiree, { jeton: signerJusque("d", fin, contenu), joueurs: 6, deja: [] });
    assert.equal(res.status, 200);
    const { mains } = await res.json();
    assert.equal(mains.length, 6);
    for (const m of mains) assert.equal(verifier(m, "s").fin, fin * 1000);
  }
});

test("une formule sans Soirée n'en distribue pas ; le nombre de joueurs suit le jeu", async () => {
  assert.equal((await poster(soiree, { jeton: acheter(formules[1]).jeton, joueurs: 3 })).status, 403);
  assert.equal((await poster(soiree, { jeton: acheter().jeton, jeu: 1, joueurs: 3 })).status, 403);
  assert.equal((await poster(soiree, { jeton: acheter().jeton, jeu: 4, joueurs: 7 })).status, 400);
});

test("distribuer ne rend aucun nouvel accès payé", async () => {
  const data = await (await poster(soiree, { jeton: signer("d", 5, "client"), joueurs: 3 })).json();
  assert.deepEqual(Object.keys(data).sort(), ["distribuees", "mains"]);
  for (const m of data.mains) assert.equal(verifier(m, "ud"), null);
});

test("les mains données par la borne s'éteignent avec l'accès payé, pas 24 h après la distribution", async (t) => {
  const depart = Date.now();
  t.mock.timers.enable({ apis: ["Date"], now: depart });
  const { jeton, telephone } = acheter();
  t.mock.timers.setTime(depart + 2 * HEURE * 1000);
  const { mains } = await (await poster(soiree, { jeton, joueurs: 3 })).json();
  for (const m of mains) assert.equal(verifier(m, "s").fin, verifier(telephone, "d").fin);
});

test("un jeton de borne d'avant les formules garde les quatre jeux, jamais au-delà de sa propre durée", async () => {
  for (const ancien of ["client", "ab-zzzzzz", "zzzzzzzz"]) {
    const jeton = signer("u", 3, ancien);
    assert.equal((await poster(tirage, { jeton, jeu: 1 })).status, 200);
    assert.equal((await poster(tirage, { jeton, jeu: 5 })).status, 403);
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

test("la page mobile reçoit l'échéance du jeton et seulement les cartes de sa formule", async () => {
  const fin = maintenant() + HEURE;
  const ancien = await (await poster(main, { jeton: signerJusque("d", fin, "client") })).json();
  assert.equal(ancien.fin, fin * 1000);
  assert.ok(ancien.cartes.every((c) => c.id <= 95));
  const nuit = await (await poster(main, { jeton: acheter(formules[1]).telephone })).json();
  assert.deepEqual(nuit.cartes.map((c) => c.id), [201, 203, 204, 205, 206, 207, 208, 209, 210]);
  assert.deepEqual(nuit.jeux.map((j) => j.id), [5]);
  assert.equal((await poster(main, { jeton: signerJusque("d", fin, "abcdefabcdef-99-1_2") })).status, 403, "formule inconnue");
  for (const contenu of ["100-101-102-103-104", "1_4_100-101-102-103-104"]) {
    const cinq = await (await poster(main, { jeton: signerJusque("s", fin, contenu) })).json();
    assert.deepEqual(cinq.cartes.map((c) => c.id), [100, 101, 102, 103, 104]);
  }
  assert.equal((await poster(main, { jeton: signer("u", 1, "client") })).status, 403);
});

test("l'écran annonce la même échéance que le serveur", () => {
  const Grimoire = new Function("Langue", "ecrire", `${readFileSync(new URL("../public/carte.js", import.meta.url), "utf8")}; return Grimoire;`)({ surChangement() {} }, () => {});
  const jeton = signer("d", 5, "client");
  assert.equal(Grimoire.echeance(jeton), verifier(jeton, "d").fin);
});
