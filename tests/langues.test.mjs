/* Français, anglais, espagnol : aucune phrase oubliée, à l'écran comme sur les cartes. Aucun réseau. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const TRADUCTIONS = new Function(`${lire("public/traductions.js")}; return TRADUCTIONS;`)();
const source = lire("netlify/lib/traductions.mjs");
const { traduireCarte } = await import("../netlify/lib/traductions.mjs");
const { langueValide } = await import("../netlify/lib/langues.mjs");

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
  for (const f of ["borne.js", "jeux.js", "main.js", "carte.js"]) {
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

test("seules les trois langues sont acceptées", () => {
  for (const faux of ["de", "constructor", "../x", null, 3, undefined]) assert.equal(langueValide(faux), "fr");
  assert.equal(langueValide("es"), "es");
});

test("le rappel de sécurité sur les poppers est garanti dans les trois langues", async () => {
  const { ensurePoppersWarning } = await import("../netlify/functions/chat.mjs");
  const ecrits = { fr: /hypotenseur/, en: /blood-pressure/, es: /hipotensores/ };
  for (const [langue, terme] of Object.entries(ecrits)) {
    const reponse = ensurePoppersWarning("professeur", "poppers ?", "Propyl.", langue);
    assert.match(reponse, terme);
    assert.match(reponse, /Viagra.*Cialis.*Levitra/);
    assert.equal(ensurePoppersWarning("professeur", "poppers ?", reponse, langue), reponse); /* jamais en double */
  }
  assert.match(ensurePoppersWarning("professeur", "¿Qué es el amilo?", "Es fuerte.", "es"), /hipotensores/);
  assert.equal(ensurePoppersWarning("professeur", "Une bougie ?", "Oui.", "fr"), "Oui.");
});
