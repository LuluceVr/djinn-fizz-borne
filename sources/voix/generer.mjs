/* Enregistre les salutations du Djinn dans public/voix, une fois pour toutes : la borne les dit ensuite sans appel payant.
   Seules les répliques nouvelles ou modifiées sont demandées à OpenAI (textes.json retient ce qui a été dit, et par quelle voix).
   Usage : OPENAI_API_KEY=… FFMPEG=/chemin/ffmpeg node sources/voix/generer.mjs
   Chaque prise est réécoutée par l'IA de dictée : la voix avale parfois une fin de phrase ou change de langue. Elle recommence alors.
   FFMPEG allège les fichiers d'environ trois fois ; sans lui, ils sont gardés tels que reçus. */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { MODELES } from "../../netlify/lib/couts.mjs";
import { aEnregistrer } from "./liste.mjs";

const dossier = fileURLToPath(new URL("../../public/voix/", import.meta.url)), liste = new URL("textes.json", import.meta.url);
const ffmpeg = process.env.FFMPEG, voulus = aEnregistrer(), faits = existsSync(liste) ? JSON.parse(readFileSync(liste, "utf8")) : {};
mkdirSync(dossier, { recursive: true });

const PRISES = 8, autorisation = { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` };
const mots = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().match(/[a-z0-9]+/g) || [];
async function fidele(son, texte, langue) {
  const demande = new FormData();
  demande.set("model", MODELES.dictee);
  demande.set("language", langue);
  demande.set("file", new Blob([son], { type: "audio/mpeg" }), "prise.mp3");
  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: autorisation, body: demande, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`réécoute impossible, statut ${res.status}`);
  const entendus = new Set(mots((await res.json()).text)), voulus = mots(texte);
  return voulus.filter((m) => entendus.has(m)).length / voulus.length >= 0.9;
}

async function enregistrer([fichier, { voix, texte }], prise = 1) {
  const res = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { ...autorisation, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODELES.voix, voice: voix, input: texte }), signal: AbortSignal.timeout(60_000)
  });
  if (!res.ok) throw new Error(`${fichier} : statut ${res.status}`);
  let son = Buffer.from(await res.arrayBuffer());
  if (!await fidele(son, texte, fichier.slice(-2))) {
    if (prise === PRISES) throw new Error(`${fichier} : aucune prise fidèle sur ${PRISES}, reformuler la réplique`);
    return enregistrer([fichier, { voix, texte }], prise + 1);
  }
  if (ffmpeg) son = execFileSync(ffmpeg, ["-loglevel", "error", "-i", "pipe:0", "-ac", "1", "-ar", "24000", "-b:a", "48k", "-map_metadata", "-1", "-f", "mp3", "pipe:1"], { input: son });
  writeFileSync(`${dossier}${fichier}.mp3`, son);
  faits[fichier] = { voix, texte };
}

const aFaire = Object.entries(voulus).filter(([f, v]) => !existsSync(`${dossier}${f}.mp3`) || JSON.stringify(faits[f]) !== JSON.stringify(v));
const echecs = [];
await Promise.all(Array.from({ length: 6 }, async () => { for (let x; (x = aFaire.shift());) await enregistrer(x).catch((err) => echecs.push(err.message)); }));
for (const f of readdirSync(dossier)) if (!voulus[f.replace(/\.mp3$/, "")]) rmSync(dossier + f); /* réplique retirée */
writeFileSync(liste, `${JSON.stringify(Object.fromEntries(Object.keys(voulus).filter((f) => faits[f]).map((f) => [f, faits[f]])), null, 1)}\n`);
console.log(`${Object.keys(voulus).length} salutations, ${echecs.length} échec(s)`, ...echecs);
process.exitCode = echecs.length ? 1 : 0;
