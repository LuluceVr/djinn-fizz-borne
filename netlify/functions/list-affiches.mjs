import { readdir } from "node:fs/promises";
import path from "node:path";

const IMAGES = /\.(?:jpe?g|png|webp)$/i;

/* « 5113081235_03.webp » → « Réf. 5113081235 » ; les noms rédigés sont gardés tels quels. */
function titre(fichier) {
  const nom = path.parse(fichier).name;
  const reference = /^(\d{6,})/.exec(nom)?.[1];
  return reference ? `Réf. ${reference}` : nom.replace(/[-_]+/g, " ");
}

export default async () => {
  let fichiers = [];
  try {
    fichiers = await readdir(path.join(process.cwd(), "public", "affiches"));
  } catch (err) {
    console.error("Affiches illisibles :", err.message);
  }
  return Response.json(fichiers.filter((f) => IMAGES.test(f)).sort().map((f) => ({ title: titre(f), src: `affiches/${f}` })));
};
