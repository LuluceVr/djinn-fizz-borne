/* Étape 4 : images envoyées, coffrets, costumes et affiches, style des transitions réglé sur la borne, bips du sablier. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import vm from "node:vm";
import sharp from "sharp";
import { fauxSupabase, stockage } from "./outils/serveur.mjs";

Object.assign(process.env, { UNLOCK_SECRET: "secret-de-test", ADMIN_PASSWORD: "un-mot-de-passe-long", SUPABASE_URL: "http://supabase.test", SUPABASE_SERVICE_ROLE_KEY: "test", SEGMIND_API_KEY: "test" });
const blobs = await stockage();
after(() => blobs.stop());
const livree = { id: 1, usage: "affiche", titre: "Réf. 5113081235", fichiers: { image: "affiches/5113081235_03.webp" }, personnage: null, debut: null, fin: null, avec_titre: false, actif: true, ordre: 1, revision: 1 };
const base = fauxSupabase({ cartes: [{ id: 1, texte: "Exemple", suggestion_boutique: "", niveau: "Tendre" }], medias: [livree], reglages: { code_caisse: "804271", code_caisse_actif: false, transition_ecrans: "celeste" } });
const vraiFetch = globalThis.fetch;
const portraits = []; /* demandes parties chez Segmind */
globalThis.fetch = async (url, options) => {
  const { hostname } = new URL(String(url?.url || url));
  if (hostname === "supabase.test") return base.repondre(url, options);
  if (hostname === "127.0.0.1") return vraiFetch(url, options);
  portraits.push(String(options?.body));
  return Response.json({ request_id: "d".repeat(32), status: "QUEUED" });
};
console.error = console.warn = () => { /* refus et pannes simulés */ };

const { ouvrirSession } = await import("../netlify/lib/administration.mjs");
const { oublier } = await import("../netlify/lib/cartes.mjs");
const { affiches, controlerLigne, costumesDuJour } = await import("../netlify/lib/catalogue.mjs");
const { effacerOrphelins } = await import("../netlify/lib/visuels.mjs");
const { default: envoyer } = await import("../netlify/functions/admin-visuels.mjs");
const { default: catalogue } = await import("../netlify/functions/admin-catalogue.mjs");
const { default: montrer } = await import("../netlify/functions/visuel.mjs");
const { default: listeAffiches } = await import("../netlify/functions/list-affiches.mjs");
const { default: portrait } = await import("../netlify/functions/faceswap.mjs");
const { default: jeux } = await import("../netlify/functions/jeux.mjs");
const { default: borne } = await import("../netlify/functions/boutique.mjs");
const { default: reglagesBorne } = await import("../netlify/functions/borne-reglages.mjs");

const { jeton } = ouvrirSession();
const lireJson = async (res) => ({ statut: res.status, ...await res.json() });
const deposer = async (octets, usage = "coffret", type = "image/png", entete = jeton) => lireJson(await envoyer(new Request(`http://borne.test/api/admin/visuels?usage=${usage}`, { method: "POST", headers: { Authorization: `Bearer ${entete}`, "Content-Type": type }, body: octets })));
const gerer = async (corps) => lireJson(await catalogue(new Request("http://borne.test", { method: "PUT", headers: { Authorization: `Bearer ${jeton}` }, body: JSON.stringify(corps) })));
const servir = (usage, fichier) => montrer(new Request("http://borne.test"), { params: { usage, fichier } });
const uni = (width, height, autres = {}) => sharp({ create: { width, height, channels: 3, background: "#803060", ...autres } });
const photo = await uni(700, 1200).png().toBuffer();
const carre = await uni(600, 600).png().toBuffer();

test("une image acceptée est redessinée en WebP, sans lieu ni date de prise de vue, sous un nom choisi par le serveur", async () => {
  const jpeg = await uni(1200, 700).withExif({ IFD0: { Copyright: "secret de famille" }, IFD3: { GPSLatitudeRef: "N" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const recu = await deposer(jpeg, "coffret", "image/jpeg");
  assert.equal(recu.statut, 201);
  assert.match(recu.cle, /^coffret\/[0-9a-f]{32}\.webp$/);
  const res = await servir(...recu.cle.split("/"));
  assert.deepEqual([res.status, res.headers.get("content-type"), res.headers.get("x-content-type-options")], [200, "image/webp", "nosniff"]);
  const octets = Buffer.from(await res.arrayBuffer()), m = await sharp(octets).metadata();
  assert.deepEqual([m.format, m.width, m.height, m.exif, m.orientation], ["webp", 840, 1440, undefined, undefined]);
  assert.ok(!octets.includes("secret de famille"));
});

test("un costume garde sa transparence, une affiche ses proportions", async () => {
  const detoure = await sharp({ create: { width: 900, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer();
  const costume = await deposer(detoure, "costume"), affiche = await deposer(await uni(1000, 1500).webp().toBuffer(), "affiche", "image/webp");
  const c = await sharp(base.fichiers.get(costume.cle).octets).metadata(), a = await sharp(base.fichiers.get(affiche.cle).octets).metadata();
  assert.deepEqual([c.width, c.height, c.hasAlpha], [760, 760, true]);
  assert.deepEqual([a.width, a.height], [1000, 1500]);
});

test("tout autre fichier est refusé, quel que soit le type annoncé, et rien n'est déposé", async () => {
  const avant = base.fichiers.size;
  const gif = await uni(400, 700).gif().toBuffer();
  const anime = await sharp([await uni(400, 700).png().toBuffer(), await uni(400, 700, { background: "#0f0" }).png().toBuffer()], { join: { animated: true } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();
  const apng = Buffer.concat([photo.subarray(0, 33), Buffer.from("000000086163544c0000000200000000f38d9370", "hex"), photo.subarray(33)]);
  const refuses = {
    "SVG déguisé": Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="1200"><script>alert(1)</script></svg>'), "page HTML": Buffer.from("<!doctype html><script>alert(1)</script>"),
    GIF: gif, "WebP animé": anime, "PNG animé": apng, "image coupée": photo.subarray(0, photo.length / 2), "signature seule": Buffer.concat([photo.subarray(0, 8), Buffer.alloc(200)]),
    "trop petite": await uni(300, 500).png().toBuffer(), "trop grande": await uni(4100, 700).png().toBuffer(), vide: Buffer.alloc(0)
  };
  for (const [nom, octets] of Object.entries(refuses)) assert.equal((await deposer(octets)).statut, 422, nom);
  assert.ok([413, 422].includes((await deposer(Buffer.concat([photo, Buffer.alloc(4 * 1024 * 1024)]))).statut), "trop lourde");
  assert.equal((await deposer(photo, "logo")).statut, 400);
  assert.equal((await deposer(photo, "coffret", "image/png", "faux")).statut, 401);
  assert.equal(base.fichiers.size, avant);
});

test("seul un nom du serveur se lit, jamais un autre chemin de l'espace privé", async () => {
  for (const [u, f] of [["coffret", "../../config.webp"], ["autre", `${"a".repeat(32)}.webp`], ["coffret", "essai.webp"], ["coffret", `${"a".repeat(32)}.webp`]]) assert.equal((await servir(u, f)).status, 404, `${u}/${f}`);
});

test("un coffret s'ajoute, s'attribue à un jeu et se voit sur la borne ; utilisé ou visible, il ne se supprime pas", async () => {
  const { cle } = await deposer(photo);
  const fiche = { usage: "coffret", titre: "Velours", fichiers: { image: cle }, avec_titre: true, actif: true };
  const coffret = (await gerer({ action: "enregistrer", table: "medias", id: null, valeurs: fiche })).medias.at(-1);
  assert.deepEqual([coffret.titre, coffret.ordre], ["Velours", 2]);
  const jeu = base.tables.jeux[0];
  const lie = await gerer({ action: "enregistrer", table: "jeux", id: jeu.id, revision: 1, valeurs: { ...jeu, coffret_id: coffret.id } });
  assert.equal(lie.statut, 200);
  const surBorne = async () => (await (await jeux(new Request("http://borne.test"), {})).json()).jeux.find((j) => j.id === jeu.id).coffret;
  assert.deepEqual(await surBorne(), { image: `/visuels/${cle}`, avecTitre: true });

  const supprimer = (revision) => gerer({ action: "supprimer", table: "medias", id: coffret.id, revision });
  assert.equal((await supprimer(1)).statut, 409, "visible");
  assert.equal((await gerer({ action: "enregistrer", table: "medias", id: coffret.id, revision: 1, valeurs: { ...fiche, actif: false } })).statut, 200);
  assert.equal(await surBorne(), null, "masqué : coffret d'origine");
  assert.match((await supprimer(2)).error, /utilise ce coffret/);
  assert.equal((await gerer({ action: "enregistrer", table: "jeux", id: jeu.id, revision: 2, valeurs: { ...jeu, coffret_id: null } })).statut, 200);
  assert.equal((await supprimer(1)).statut, 409, "fiche périmée");
  assert.equal((await supprimer(2)).statut, 200);
  assert.ok(!base.fichiers.has(cle));
});

test("une fiche ne peut désigner qu'une image envoyée, du bon usage", () => {
  const monde = { medias: [livree], jeux: [], formules: [], taux: [] }, cle = (u) => `${u}/${"b".repeat(32)}.webp`;
  const erreurs = (v, id = null) => Object.keys(controlerLigne("medias", { titre: "Essai", actif: false, avec_titre: false, ...v }, monde, id).erreurs).sort();
  assert.deepEqual(erreurs({ usage: "affiche", fichiers: { image: cle("affiche") } }), []);
  for (const image of [cle("coffret"), "https://ailleurs.test/a.webp", "affiches/../config.js", livree.fichiers.image, null]) assert.deepEqual(erreurs({ usage: "affiche", fichiers: { image } }), ["fichier_image"], image);
  assert.deepEqual(erreurs({ ...livree, titre: "Renommée" }, 1), []);
  assert.deepEqual(erreurs({ usage: "costume", personnage: "voyant", fichiers: { ferme: cle("costume") } }), ["fichier_ouvert"]);
  const complet = { usage: "costume", personnage: "voyant", fichiers: { ferme: cle("costume"), ouvert: cle("costume") } };
  assert.deepEqual(erreurs({ ...complet, debut: "12-01", fin: "01-06" }), []);
  assert.deepEqual(erreurs({ ...complet, debut: "12-01" }), ["fin"]);
  assert.deepEqual(erreurs({ ...complet, debut: "02-30", fin: "04-31" }), ["debut", "fin"]);
  assert.deepEqual(erreurs({ ...complet, personnage: "inconnu" }), ["personnage"]);
});

test("le costume du jour suit la saison à l'heure de Paris, même à cheval sur le Nouvel An", async () => {
  const c = (id, debut, fin, autres) => ({ id, usage: "costume", personnage: "animateur", titre: "", fichiers: { ferme: `costume/${String(id).repeat(32)}.webp`, ouvert: "costume/o.webp" }, debut, fin, actif: true, ordre: id, ...autres });
  const porte = (medias, date) => costumesDuJour(medias, new Date(date)).animateur?.ferme.slice(-6, -5);
  const garde = [c(1, null, null), c(2, "12-01", "01-06"), c(3, "10-25", "10-31"), c(4, "12-20", "12-31", { actif: false })];
  assert.equal(porte(garde, "2027-12-25T12:00Z"), "2");
  assert.equal(porte(garde, "2027-01-06T22:59Z"), "2");
  assert.equal(porte(garde, "2027-01-06T23:00Z"), "1", "minuit à Paris");
  assert.equal(porte(garde, "2027-10-31T12:00Z"), "3");
  assert.equal(porte([garde[1]], "2027-06-01T12:00Z"), undefined);
  const { animateur } = costumesDuJour([garde[0]]);
  assert.equal(animateur.clindoeil, animateur.ferme, "une pose absente reprend la bouche fermée");
  base.tables.medias.push({ ...garde[0], id: 90, revision: 1 });
  oublier();
  assert.deepEqual(Object.keys((await (await borne()).json()).costumes), ["animateur"]);
  base.tables.medias.pop();
});

test("les affiches suivent /admin : ordre, titre, masquage ; une affiche livrée ne se supprime pas", async () => {
  oublier();
  const lister = async () => (await listeAffiches()).json();
  const avant = await lister();
  assert.equal(avant[0].src, livree.fichiers.image);
  assert.equal(new Set(avant.map((a) => a.src)).size, avant.length);
  const masquee = await gerer({ action: "enregistrer", table: "medias", id: 1, revision: 1, valeurs: { ...livree, actif: false } });
  assert.equal(masquee.statut, 200);
  assert.ok(!(await lister()).some((a) => a.src === livree.fichiers.image), "masquée, même si son fichier est toujours dans le dossier");
  assert.match((await gerer({ action: "supprimer", table: "medias", id: 1, revision: 2 })).error, /livrée/);
  assert.deepEqual(affiches([{ ...livree, ordre: 2 }, { ...livree, id: 5, titre: "Neuve", ordre: 1, fichiers: { image: `affiche/${"c".repeat(32)}.webp` } }]).map((a) => a.title), ["Neuve", livree.titre]);
});

test("une affiche envoyée sert au Studio tant qu'elle est visible ; masquée ou inventée, aucun portrait n'est facturé", async () => {
  const { cle } = await deposer(await uni(900, 1200).jpeg().toBuffer(), "affiche", "image/jpeg");
  base.tables.medias.push({ ...livree, id: 80, fichiers: { image: cle }, actif: true });
  oublier();
  const creer = (targetUrl) => portrait(new Request("http://borne.test", { method: "POST", body: JSON.stringify({ selfieBase64: `data:image/png;base64,${carre.toString("base64")}`, targetUrl, majeur: true, consentement: true }) }));
  assert.equal((await creer(`/visuels/${cle}`)).status, 202);
  assert.ok(portraits.some((p) => p.includes(base.fichiers.get(cle).octets.toString("base64").slice(0, 200))));
  portraits.length = 0;
  base.tables.medias.at(-1).actif = false;
  oublier();
  for (const faux of [`/visuels/${cle}`, "/visuels/affiche/../coffret/a.webp", "https://ailleurs.test/a.webp"]) assert.equal((await creer(faux)).status, 400, faux);
  assert.equal(portraits.length, 0);
  base.tables.medias.pop();
});

test("le ménage n'efface que les images sans fiche, après un jour ; base muette, il n'efface rien", async () => {
  base.fichiers.clear();
  const { cle: gardee } = await deposer(carre, "costume"), { cle: perdue } = await deposer(carre, "costume");
  base.tables.medias.push({ id: 91, usage: "costume", fichiers: { ferme: gardee }, revision: 1 });
  assert.equal(await effacerOrphelins(), 0);
  const demain = Date.now() + 25 * 3600_000;
  base.panne = true;
  await assert.rejects(effacerOrphelins(demain));
  base.panne = false;
  assert.equal(await effacerOrphelins(demain), 1);
  assert.deepEqual([base.fichiers.has(gardee), base.fichiers.has(perdue)], [true, false]);
  base.tables.medias.pop();
});

test("sur la borne, le style des transitions ne change qu'avec le code de l'équipe", async () => {
  oublier();
  const demander = async (method, corps, ip = "1.1.1.1") => lireJson(await reglagesBorne(new Request("http://borne.test", { method, body: JSON.stringify(corps) }), { ip }));
  assert.equal((await demander("PUT", { transition: "grimoire" })).statut, 401);
  assert.equal((await demander("POST", { code: "000000" })).statut, 401);
  const acces = await demander("POST", { code: "804271" });
  assert.deepEqual([acces.statut, acces.transition], [200, "celeste"], "même si le paiement en caisse est coupé");
  assert.equal((await demander("PUT", { jeton: acces.jeton, transition: "pirate" })).statut, 422);
  base.ligne = { ...base.ligne, brouillon: { adresse: "Essai", transition_ecrans: "celeste" } };
  assert.equal((await demander("PUT", { jeton: acces.jeton, transition: "grimoire" })).statut, 200);
  assert.deepEqual([base.ligne.transition_ecrans, base.ligne.brouillon], ["grimoire", { adresse: "Essai", transition_ecrans: "grimoire" }]);
  assert.equal((await (await borne()).json()).transition, "grimoire");
  /* Cinq codes faux bloquent l'icône ; un code changé ferme l'accès ouvert */
  for (let i = 0; i < 5; i++) await demander("POST", { code: "000000" }, "2.2.2.2");
  assert.equal((await demander("POST", { code: "804271" }, "2.2.2.2")).statut, 429);
  base.ligne = { ...base.ligne, code_caisse: "975310", version: base.ligne.version + 1 };
  oublier();
  assert.equal((await demander("PUT", { jeton: acces.jeton, transition: "aucune" })).statut, 401);
});

test("sablier : le décompte suit l'horloge, les bips se resserrent jusqu'au gong", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  for (const duree of [5, 10, 30, 120]) {
    const noeud = () => ({ dataset: {}, classList: { add() { }, remove() { }, toggle() { } }, style: { setProperty() { } }, append() { }, replaceChildren() { }, setAttribute() { }, addEventListener(_, f) { this.clic = f; }, textContent: "" });
    const crees = [], bouton = noeud(), bips = [], vus = [];
    let gong = 0;
    const monde = { Langue: { surChangement() { } }, Date, setTimeout, clearTimeout, matchMedia: () => ({ matches: false }), ecrire(n, texte, v) { n.textContent = texte === "{n}" ? v.n() : texte; return n; }, document: { createElement: () => { const n = noeud(); crees.push(n); return n; } } };
    const Grimoire = vm.runInNewContext(`${readFileSync(new URL("../public/carte.js", import.meta.url), "utf8")}; Grimoire`, monde);
    const depart = Date.now();
    const s = Grimoire.sablier(bouton, { tic: (tension) => { bips.push([Date.now() - depart, tension]); }, gong: () => { gong = Date.now() - depart; } });
    s.preparer(duree);
    bouton.clic();
    while (!gong && Date.now() - depart < duree * 1000 + 5000) {
      t.mock.timers.tick(10);
      const affiche = crees.find((n) => n.textContent !== "" && Number.isInteger(Number(n.textContent)));
      if (affiche && !gong) vus.push([Date.now() - depart, Number(affiche.textContent)]);
    }
    assert.ok(Math.abs(gong - duree * 1000) <= 30, `gong à ${gong}`);
    for (const [ms, n] of vus) assert.ok(Math.abs(n - Math.ceil((duree * 1000 - ms) / 1000)) <= (ms % 1000 <= 20 ? 1 : 0), `${n} affiché à ${ms} ms`);
    assert.deepEqual([...new Set(vus.map(([, n]) => n))], Array.from({ length: duree }, (_, i) => duree - i), "chaque seconde se voit");
    const ecarts = bips.slice(1).map(([ms], i) => ms - bips[i][0]), fin = ecarts.filter((_, i) => bips[i][1] > 0);
    assert.ok(fin.length >= (duree < 10 ? 3 : 5), `${fin.length} bips dans la finale`); /* une carte de 5 s n'a que 2 s de finale */
    assert.ok(ecarts.slice(0, -fin.length).every((e) => Math.abs(e - 1000) <= 25), `un bip par seconde avant la finale : ${ecarts}`);
    fin.slice(1).forEach((e, i) => assert.ok(e <= fin[i] + 25, `bips de plus en plus rapprochés : ${fin}`));
    assert.ok(fin.at(-1) < fin[0] / 2.5, `de ${fin[0]} à ${fin.at(-1)} ms`);
  }
});
