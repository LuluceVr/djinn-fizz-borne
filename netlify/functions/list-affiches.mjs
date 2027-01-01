import { readdir } from "node:fs/promises";
import path from "node:path";
import { boutique } from "../lib/cartes.mjs";
import { affiches } from "../lib/catalogue.mjs";

const IMAGES = /\.(?:jpe?g|png|webp)$/i;

/* « 5113081235_03.webp » → « Réf. 5113081235 » ; les noms rédigés sont gardés tels quels. */
function titre(fichier) {
  const nom = path.parse(fichier).name;
  const reference = /^(\d{6,})/.exec(nom)?.[1];
  return reference ? `Réf. ${reference}` : nom.replace(/[-_]+/g, " ");
}

/* Les affiches et leur ordre viennent de /admin. Un fichier du dossier sans fiche s'ajoute à la fin ; sans base, tout le dossier s'affiche. */
export default async () => {
  let fichiers = [];
  try {
    fichiers = await readdir(path.join(process.cwd(), "public", "affiches"));
  } catch (err) {
    console.error("Affiches illisibles :", err.message);
  }
  const medias = await boutique().then((b) => b.medias, () => []);
  const connues = new Set(medias.map((m) => m.fichiers.image));
  return Response.json([...affiches(medias), ...fichiers.filter((f) => IMAGES.test(f) && !connues.has(`affiches/${f}`)).sort().map((f) => ({ title: titre(f), src: `affiches/${f}` }))]);
};
