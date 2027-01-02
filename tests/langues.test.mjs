/* Français, anglais, espagnol : aucune phrase oubliée, à l'écran comme sur les cartes. Aucun réseau. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const TRADUCTIONS = new Function(`${lire("public/traductions.js")}; ${lire("public/repliques.js")}; return TRADUCTIONS;`)();
const source = lire("netlify/lib/traductions.mjs");
const { traduireCarte } = await import("../netlify/lib/traductions.mjs");
const { devinerLangue, langueValide } = await import("../netlify/lib/langues.mjs");

/* Écrits pareil dans les trois langues */
const SANS_TRADUCTION = new Set(["Djinn Fizz", "Designed & powered by", "DJINN FIZZ", "DF", "18", "+", "0%", "Welcome!", "¡Bienvenido!", "Ask me in your language.",
  "Français", "English", "Español", "A²i", "Djinn Fizz — Borne interactive", "Vos cartes — Djinn Fizz"]);

test("chaque phrase écrite dans les deux pages est traduite", () => {
  for (const page of ["public/index.html", "public/main.html"]) {
    const html = lire(page).replace(/<!--[\s\S]*?-->|<svg[\s\S]*?<\/svg>|<script[\s\S]*?<\/script>|<head>[\s\S]*?<\/head>/g, "<>").replace(/<div id="speech-bubble"[\s\S]*?<\/div>/, "");
    const clair = (t) => t.replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
    const textes = [...html.replace(/<[^>]*>/g, "\n\n\u0001").split("\u0001"), ...[...html.matchAll(/(?:aria-label|placeholder|alt|title)="([^"]+)"/g)].map((m) => m[1])].map(clair);
    for (const t of textes) if (/\p{L}{2}/u.test(t) && !SANS_TRADUCTION.has(t)) assert.ok(TRADUCTIONS[t], `${page} : « ${t} »`);
  }
});

test("chaque phrase posée par les scripts est traduite", () => {
  for (const f of ["accueils.js", "borne.js", "jeux.js", "main.js", "carte.js", "soiree.js"]) {
    const code = lire(`public/${f}`).replace(/\/\*[\s\S]*?\*\//g, "").replace(/console\.\w+\(.*$/gm, "");
    for (const [, brut] of code.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) {
      const t = JSON.parse(`"${brut}"`);
      /* Une phrase : des lettres et une espace, avec une majuscule, un accent ou une ponctuation française */
      const phrase = / /.test(t) && /^[A-ZÀ-Ý«{+−\d]/.test(t) && /\p{L}{2}/u.test(t) && !/^(?:M\d|Le service|Demande refusée|Trop d'essais)/.test(t);
      if (phrase) assert.ok(TRADUCTIONS[t], `${f} : « ${t} »`);
    }
  }
});

test("les deux traductions existent et gardent les mêmes valeurs à remplir", () => {
  const valeurs = (t) => [...t.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
  for (const [fr, t] of Object.entries(TRADUCTIONS)) {
    assert.equal(t.length, 2, fr);
    for (const x of t) {
      assert.ok(x.trim(), fr);
      assert.equal(valeurs(x), valeurs(fr), fr);
    }
  }
});

test("les 124 cartes jouables ont deux traductions, jamais plus longues que la plus longue carte française", () => {
  const lignes = [...source.matchAll(/^ {2}(\d+): (\[.*\]),?$/gm)].map(([, id, l]) => [Number(id), ...JSON.parse(l)]);
  assert.deepEqual(lignes.map(([id]) => id), Array.from({ length: 125 }, (_, i) => i + 1).filter((id) => id !== 68)); /* n° 68 : poppers, jamais jouée */
  for (const [id, , en, es] of lignes) for (const t of [en, es]) assert.ok(t && t.length <= 156, `carte ${id}`);
});

test("une carte modifiée en français n'affiche pas une traduction périmée ; une colonne Supabase passe avant le code", () => {
  const texte = "Plongez votre regard dans celui de votre partenaire sans parler et sans rire pendant 30 secondes.";
  assert.equal(createHash("sha256").update(texte).digest("hex").slice(0, 8), "fdf6f5fa");
  const carte = { id: 16, texte, suggestion_boutique: "Bougie d'ambiance tamisée" };
  assert.match(traduireCarte(carte).en.texte, /^Gaze deep/);
  assert.equal(traduireCarte(carte).es.boutique, "Vela de ambiente de luz tenue");
  assert.deepEqual(traduireCarte({ ...carte, texte: "Autre consigne." }), {});
  assert.equal(traduireCarte({ ...carte, texte: "Autre consigne.", texte_en: "Another task." }).en.texte, "Another task.");
});

test("le script de la migration V2 porte les mêmes textes que le code, chacun lié à son texte français", () => {
  const lignes = [...source.matchAll(/^ {2}(\d+): (\[.*\]),?$/gm)].map(([, id, l]) => [id, ...JSON.parse(l)]);
  const sql = lire("sources/cartes/colonnes-traductions.sql");
  const ecrit = (t) => `'${t.replaceAll("'", "''")}'`;
  for (const [id, ...textes] of lignes) assert.ok(sql.includes(`(${id}, ${textes.map(ecrit).join(", ")})`), `carte ${id}`);
});

test("un drapeau touché fixe la langue du Djinn ; sans drapeau, chacun peut écrire dans la sienne", async () => {
  const { consigneLangue, rappelLangue } = await import("../netlify/lib/cerveau.mjs");
  for (const [langue, nom] of Object.entries({ fr: "français", en: "anglais", es: "espagnol" })) {
    assert.match(consigneLangue(langue, true), new RegExp(`a choisi le ${nom}`));
    assert.doesNotMatch(consigneLangue(langue, true), /langue du dernier message/);
    assert.match(consigneLangue(langue, false), /langue du dernier message/);
    assert.notEqual(rappelLangue(langue, true), rappelLangue(langue, false));
  }
});

test("sans drapeau, la langue du message est reconnue, ou laissée au modèle, ou celle de l'écran", () => {
  const cas = { fr: ["Mon signe est Lion", "Je suis Lion", "Quelle huile choisir ?", "J'ai envie d'un cadeau"], en: ["Can you suggest a poster?", "Which poppers are best?", "I'm a Leo"],
    es: ["Soy Leo, ¿qué me espera esta noche?", "Busco un regalo para mi novia"], autre: ["Welches Massageöl empfehlen Sie mir?", "Was ist das für ein Spiel?", "Quale olio mi consigli per un massaggio?", "Какое масло?"] };
  for (const [langue, textes] of Object.entries(cas)) for (const t of textes) assert.equal(devinerLangue([t]), langue, t);
  for (const t of ["poppers", "Massage tantrique doux", "Huile comestible fraise", "Gémeaux"]) assert.equal(devinerLangue([t]), null, t);
  assert.equal(devinerLangue(["lingerie", "Which gift would you choose?"]), "en"); /* mot seul : la conversation continue */
});

test("seules les trois langues sont acceptées", () => {
  for (const faux of ["de", "constructor", "../x", null, 3, undefined]) assert.equal(langueValide(faux), "fr");
  assert.equal(langueValide("es"), "es");
});

test("le rappel de sécurité sur les poppers est garanti dans les trois langues", async () => {
  const { ensurePoppersWarning } = await import("../netlify/lib/cerveau.mjs");
  const ecrits = { fr: /hypotenseur/, en: /blood-pressure/, es: /hipotensores/ };
  for (const [langue, terme] of Object.entries(ecrits)) {
    const reponse = ensurePoppersWarning("poppers ?", "Propyl.", langue);
    assert.match(reponse, terme);
    assert.match(reponse, /Viagra.*Cialis.*Levitra/);
    assert.equal(ensurePoppersWarning("poppers ?", reponse, langue), reponse); /* jamais en double */
  }
  assert.match(ensurePoppersWarning("¿Qué es el amilo?", "Es fuerte.", "es"), /hipotensores/);
  assert.equal(ensurePoppersWarning("Une bougie ?", "Oui.", "fr"), "Oui.");
});

test("le rappel ne vient que si l'on parle vraiment de poppers, et ne se répète pas", async () => {
  const { ensurePoppersWarning, parleDePoppers } = await import("../netlify/lib/cerveau.mjs");
  for (const t of ["des poppers", "Rush herbal popper spray", "nitrite d'amyle", "amylnitrite", "le propyle", "isobutyl", "pentilo", "nitritos"]) assert.ok(parleDePoppers(t), t);
  for (const t of ["lubrifiant sans propylène glycol", "propylparaben", "isopropyl alcohol", "butylène", "un hôpital", "amylase"]) assert.ok(!parleDePoppers(t), t);
  for (const langue of ["fr", "en", "es"]) {
    const rappel = ensurePoppersWarning("poppers ?", "", langue).trim();
    /* Recopié par le modèle hors sujet, ou une seconde fois : retiré, le reste de la réponse est intact */
    for (const copie of [rappel, rappel.replace("⚠️ ", ""), `**${rappel}**`]) {
      assert.equal(ensurePoppersWarning("Une bougie ?", `Oui. ${copie}`, langue), "Oui.");
      assert.equal(ensurePoppersWarning("poppers ?", `Oui. ${copie} Autre chose ?`, langue, true), "Oui. Autre chose ?");
    }
    assert.equal(ensurePoppersWarning("poppers ?", "Oui.", langue, true), "Oui.");
    assert.equal(ensurePoppersWarning("poppers et Viagra ?", rappel, langue, true), rappel); /* la question porte dessus : la mise en garde reste */
  }
  const amene = "Je comprends. Mais il est important de rappeler que ⚠️ Contre-indication absolue : ne jamais associer les poppers au Viagra ni au Cialis. Autre chose ?";
  assert.equal(ensurePoppersWarning("poppers ?", amene, "fr", true), "Je comprends. Autre chose ?");
  const avis = "Il y a une contre-indication absolue entre poppers et Viagra.";
  assert.equal(ensurePoppersWarning("poppers ?", avis, "fr", true), avis);
});
