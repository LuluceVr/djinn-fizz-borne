/* Ce que chaque fichier de public/voix doit dire, et avec quelle voix, d'après public/repliques.js. Lu par generer.mjs et les tests. */
import { readFileSync } from "node:fs";
import { voixDe } from "../../netlify/lib/personnages.mjs";

export function aEnregistrer() {
  const source = readFileSync(new URL("../../public/repliques.js", import.meta.url), "utf8");
  const repliques = new Function(`const TRADUCTIONS = {}; ${source}; return Repliques;`)().parlees();
  return Object.fromEntries(repliques.flatMap(({ son, persona, textes }) => Object.entries(textes)
    .map(([langue, texte]) => [`${son}-${langue}`, { voix: voixDe(persona), texte: texte.replaceAll("**", "") }])));
}
