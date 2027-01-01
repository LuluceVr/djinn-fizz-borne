/* Étape 3 : catalogue de /admin, lecteur SumUp Solo, produits du Conseil Expert, coût des crédits IA, panne des compteurs. */
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { fauxSupabase, stockage } from "./outils/serveur.mjs";

Object.assign(process.env, {
  UNLOCK_SECRET: "secret-de-test", ADMIN_PASSWORD: "un-mot-de-passe-long", SUPABASE_URL: "http://supabase.test", SUPABASE_SERVICE_ROLE_KEY: "test",
  OPENAI_API_KEY: "test", OPENROUTER_API_KEY: "test", SUMUP_API_KEY: "sup_sk_test", SUMUP_MERCHANT_CODE: "MTEST", NODE_ENV: "test"
});
const blobs = await stockage();
after(() => blobs.stop());
const PRODUIT = { id: 9, sku_base: "D-1", marque: "MARQUE", modele: "MARQUE - BOUGIE DE MASSAGE ROSE", prix_conseille_eur: "12.90", compatibilite_soin: "Cire douce", url_image: "https://store.dreamlove.es/a.jpg" };
const cartes = [1, 2].map((id) => ({ id, niveau: "Tendre", type: "Verite", sens_ou_zone: "Vue", texte: `Exemple ${id}`, texte_en: `Example ${id}`, texte_es: `Ejemplo ${id}`, traduction_de: `Exemple ${id}`, duree_sec: 0, suggestion_boutique: "", suggestion_en: "", suggestion_es: "", public_cible: "duo", active: true, telephone_seul: false, jouable_groupe: false, paquet: "Classique", revision: 1 }));
const base = fauxSupabase({ cartes, reglages: { tpe_solo_actif: true, sumup_reader_id: "rdr_comptoir1", tours_gratuits: 3 }, produits: [PRODUIT, { ...PRODUIT, id: 10, url_image: "https://ailleurs.test/b.jpg" }] });
const externes = [];
let solo = { creation: 201, corps: { data: { client_transaction_id: "ctid-1" } }, etat: "PENDING" };
const vraiFetch = globalThis.fetch;
let panneCompteurs = false;
globalThis.fetch = async (url, options = {}) => {
  const adresse = new URL(String(url?.url || url));
  if (adresse.hostname === "127.0.0.1") { if (panneCompteurs) throw new Error("stockage en panne"); return vraiFetch(url, options); }
  if (adresse.hostname === "supabase.test") return base.repondre(url, options);
  externes.push({ hote: adresse.hostname, chemin: adresse.pathname, methode: options.method || "GET", corps: options.body });
  if (adresse.hostname === "api.sumup.com") {
    if (adresse.pathname.endsWith("/terminate")) return new Response(null, { status: 202 });
    if (adresse.pathname.endsWith("/checkout")) return Response.json(solo.corps, { status: solo.creation });
    if (adresse.pathname.endsWith("/readers") && options.method === "POST") return Response.json({ id: "rdr_borne0002", name: "Borne Djinn Fizz", status: "processing" }, { status: 201 });
    if (adresse.pathname.endsWith("/readers")) return Response.json({ items: [{ id: "rdr_comptoir1", name: "Comptoir", status: "paired" }] });
    return solo.etat === "PENDING" ? Response.json({ error_code: "NOT_FOUND" }, { status: 404 }) : Response.json({ status: solo.etat, amount: 1.5, currency: "EUR", client_transaction_id: "ctid-1", merchant_code: "MTEST" });
  }
  return adresse.hostname === "openrouter.ai" ? Response.json({ choices: [{ message: { content: "Voici." } }] }) : Response.json({ text: "Bonsoir" });
};
console.error = console.warn = () => { /* pannes simulées */ };

const { ouvrirSession } = await import("../netlify/lib/administration.mjs");
const { default: catalogue } = await import("../netlify/functions/admin-catalogue.mjs");
const { default: adminSolo } = await import("../netlify/functions/admin-solo.mjs");
const { default: reglages } = await import("../netlify/functions/admin-reglages.mjs");
const { default: envoyerSolo } = await import("../netlify/functions/solo.mjs");
const { default: suivi } = await import("../netlify/functions/paiement-suivi.mjs");
const { default: chat } = await import("../netlify/functions/chat.mjs");
const { default: ecoute } = await import("../netlify/functions/ecoute.mjs");
const { default: borne } = await import("../netlify/functions/boutique.mjs");
const { controlerLigne, JEUX, FORMULES, TAUX } = await import("../netlify/lib/catalogue.mjs");
const { demandeProduit, termes } = await import("../netlify/lib/produits.mjs");
const { traduireCarte } = await import("../netlify/lib/traductions.mjs");

const { jeton } = ouvrirSession();
const appeler = async (fonction, corps, entete = jeton) => {
  const res = await fonction(new Request("http://borne.test", { method: corps ? "PUT" : "GET", headers: { Authorization: `Bearer ${entete}` }, body: corps && JSON.stringify(corps) }), { ip: "1.1.1.1" });
  return { statut: res.status, ...await res.json() };
};
const poster = async (fonction, corps) => {
  const res = await fonction(new Request("http://borne.test", { method: "POST", body: JSON.stringify(corps) }), { ip: "1.1.1.1" });
  return { statut: res.status, ...await res.json() };
};
const enregistrer = (table, ligne, valeurs, autres) => appeler(catalogue, { action: "enregistrer", table, id: ligne?.id ?? null, revision: ligne?.revision, valeurs: { ...ligne, ...valeurs }, ...autres });

test("sans session, le catalogue et le lecteur restent fermés", async () => {
  assert.equal((await appeler(catalogue, null, "faux")).statut, 401);
  assert.equal((await appeler(adminSolo, null, "faux")).statut, 401);
});

test("un jeu se crée, se duplique, se modifie, se masque et se range ; deux appareils ne s'écrasent pas", async () => {
  const neuf = { ...JEUX[0], mecanique: "pioche", titre: "Nuit blanche", actif: false, reglages: {} };
  const cree = await appeler(catalogue, { action: "enregistrer", table: "jeux", id: null, valeurs: neuf });
  assert.equal(cree.statut, 200);
  const ligne = cree.jeux.at(-1);
  assert.deepEqual([ligne.titre, ligne.actif, ligne.ordre], ["Nuit blanche", false, 5]);
  const ouvert = await enregistrer("jeux", ligne, { actif: true, titre: "Nuit étoilée" });
  assert.equal(ouvert.jeux.at(-1).titre, "Nuit étoilée");
  assert.equal(ouvert.version, ouvert.versionAvant + 1);
  assert.equal((await enregistrer("jeux", ligne, { titre: "Trop tard" })).statut, 409);
  const range = await appeler(catalogue, { action: "ordonner", table: "jeux", ids: [5, 1, 2, 3, 4] });
  assert.deepEqual(range.jeux.map((j) => j.ordre), [2, 3, 4, 5, 1]);
  assert.equal((await appeler(catalogue, { action: "ordonner", table: "jeux", ids: [5, 1] })).statut, 409);
});

test("les erreurs de saisie sont expliquées champ par champ", () => {
  const monde = { jeux: JEUX, formules: FORMULES, taux: TAUX };
  const erreurs = (table, valeurs) => Object.keys(controlerLigne(table, valeurs, monde).erreurs);
  assert.deepEqual(erreurs("jeux", { ...JEUX[3], gratuit: true, joueurs_min: 2 }).sort(), ["gratuit", "joueurs_min"]);
  assert.deepEqual(erreurs("jeux", { ...JEUX[0], niveaux: ["Audacieux"] }), ["niveaux"]);
  assert.deepEqual(erreurs("formules", { ...FORMULES[0], prix_eur: 0.5 }), ["prix_eur"]);
  assert.deepEqual(erreurs("formules", { ...FORMULES[0], jeux: [99] }), ["jeux"]);
  assert.deepEqual(erreurs("taux", { libelle: "Doublon", taux: 20, actif: true }), ["taux"]);
  assert.deepEqual(erreurs("cartes", { ...cartes[0], texte: "Un flacon de poppers" }), ["texte"]);
  const osee = controlerLigne("cartes", { ...cartes[0], niveau: "Audacieux", telephone_seul: false }, monde);
  assert.equal(osee.valeurs.telephone_seul, true, "une Audacieuse ne passe jamais sur l'écran public");
});

test("un texte français modifié retire ses anciennes traductions, jusqu'à leur relecture", async () => {
  const [carte] = (await appeler(catalogue)).cartes;
  const change = (await enregistrer("cartes", carte, { texte: "Autre consigne" })).cartes[0];
  assert.equal(change.a_revoir, true);
  assert.deepEqual(traduireCarte(change), {});
  const relue = (await enregistrer("cartes", change, { texte_en: "Another task" }, { relue: true })).cartes[0];
  assert.equal(relue.a_revoir, false);
  assert.equal(traduireCarte(relue).en.texte, "Another task");
});

test("lecteur Solo : montant envoyé, paiement suivi, formule ouverte ; occupé ou éteint, la borne le dit", async () => {
  externes.length = 0;
  const envoi = await poster(envoyerSolo, { formule: 1 });
  assert.equal(envoi.statut, 200);
  const { chemin, corps } = externes.find((e) => e.chemin.endsWith("/checkout"));
  assert.match(chemin, /MTEST\/readers\/rdr_comptoir1\/checkout$/);
  assert.equal(JSON.parse(corps).total_amount.value, 150);
  assert.equal((await poster(suivi, { suivi: envoi.suivi })).etat, "attente");
  solo.etat = "SUCCESSFUL";
  const paye = await poster(suivi, { suivi: envoi.suivi });
  assert.equal(paye.etat, "paye");
  assert.deepEqual([paye.formule, paye.jeux], [1, [1, 2, 3, 4]]);
  solo = { creation: 422, corps: { errors: { type: "READER_OFFLINE" } }, etat: "PENDING" };
  assert.equal((await poster(envoyerSolo, { formule: 1 })).motif, "eteint");
  assert.equal((await poster(envoyerSolo, { formule: 42 })).statut, 404);
  base.ligne.tpe_solo_actif = false;
  base.ligne.version++;
  const { oublier } = await import("../netlify/lib/cartes.mjs");
  oublier();
  assert.equal((await poster(envoyerSolo, { formule: 1 })).statut, 403);
});

test("un lecteur s'associe avec son code et devient celui de la borne", async () => {
  assert.equal((await appeler(adminSolo)).choisi, "rdr_comptoir1");
  assert.equal((await appeler(adminSolo, { action: "associer", code: "12" })).statut, 422);
  const associe = await appeler(adminSolo, { action: "associer", code: "4wlf dsbf" });
  assert.equal(associe.choisi, "rdr_borne0002");
  assert.equal(base.ligne.sumup_reader_id, "rdr_borne0002");
  assert.equal((await appeler(adminSolo, { action: "choisir", id: "inconnu" })).statut, 422);
});

test("seule une demande de produit précis interroge le catalogue, avec la photo du fournisseur connu", async () => {
  for (const t of ["Vous avez une photo des menottes en fourrure ?", "Montrez-moi la bougie rose", "Combien coûte le Satisfyer Pro 2 ?", "Do you have a picture of the candle?"]) assert.ok(demandeProduit(t), t);
  for (const t of ["Je cherche une idée ludique et complice à tester en couple.", "Quelle huile pour débuter ?", "Comment raviver le désir ?"]) assert.ok(!demandeProduit(t), t);
  assert.deepEqual(termes("Montrez-moi les bougies roses"), ["bougie", "rose"]);
  const poser = (persona, message) => poster(chat, { persona, message });
  const { produits } = await poser("professeur", "Montrez-moi la bougie de massage rose");
  assert.equal(produits[0].nom, "Bougie de massage rose");
  assert.equal(produits[0].prix, 12.9);
  assert.match(produits[0].photo, /^\/\.netlify\/images\?url=https%3A%2F%2Fstore\.dreamlove\.es/);
  assert.equal(produits[1].photo, "", "aucune autre adresse n'est relayée");
  base.appels.length = 0;
  assert.deepEqual((await poser("professeur", "Comment raviver le désir ?")).produits, []);
  assert.deepEqual((await poser("animateur", "Montrez-moi la bougie")).produits, []);
  assert.ok(!base.appels.some((a) => a.includes("djinn_chercher_produits")));
  assert.ok(base.appels.every((a) => a.startsWith("GET")), "lecture seule");
});

test("dans les jeux, le Djinn connaît les règles et les prix du moment", async () => {
  externes.length = 0;
  await poster(chat, { persona: "jeux", message: "Combien ça coûte ?", jeu: 1 });
  const [{ content }] = JSON.parse(externes[0].corps).messages;
  assert.match(content, /1,50 € TTC pour 24 h/);
  assert.match(content, /joue en ce moment à : La Roue des Désirs/);
});

test("/admin reçoit le coût estimé de chaque service ; RCS, e-mail et téléphone ne vont pas sur la borne", async () => {
  Object.assign(base.ligne, { rcs_siret: "RCS-SECRET-1", email_contact: "a@boutique.test", telephone_contact: "0102030405", nom_etablissement: "Maison", relecture_s: 0 });
  base.ligne.version++;
  const { couts, publies } = await appeler(reglages);
  assert.equal(publies.rcs_siret, "RCS-SECRET-1");
  for (const nom of ["dictees_par_heure", "questions_par_heure", "voix_par_heure"]) assert.ok(couts[nom].unite > 0 && couts[nom].unite < 0.05, nom);
  const { oublier } = await import("../netlify/lib/cartes.mjs");
  oublier();
  const vu = await (await borne()).text();
  assert.doesNotMatch(vu, /RCS-SECRET|boutique\.test|0102030405/);
  assert.equal(JSON.parse(vu).relecture, 0);
});

test("compteurs en panne : aucun appel audio payant, et vingt questions au plus par heure", async () => {
  panneCompteurs = true;
  externes.length = 0;
  const dicter = () => ecoute(new Request("http://borne.test/api/ecoute", { method: "POST", headers: { "Content-Type": "audio/webm" }, body: "son" }), { ip: "5.5.5.5" });
  assert.equal((await dicter()).status, 429);
  const reponses = [];
  for (let i = 0; i < 24; i++) reponses.push(await poster(chat, { persona: "animateur", message: "Bonsoir", voice: true }));
  assert.equal(reponses.filter((r) => r.statut === 200).length, 20);
  assert.ok(reponses.every((r) => !r.audioBase64));
  assert.ok(externes.every((e) => e.hote === "openrouter.ai"));
  panneCompteurs = false;
});
