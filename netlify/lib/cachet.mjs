import path from "node:path";
import sharp from "sharp";

export const PERSONNAGES = new Set(["animateur", "professeur", "voyant"]);
const COTE_MAX = 1600; /* quelques centaines de Ko une fois compressée : très loin des 6 Mo de réponse autorisés */

/* Cachet doré en bas à droite. Il est dessiné à l'avance (PNG) : le serveur n'a aucune police installée. */
export async function tamponner(image, personnage) {
  const { data, info } = await sharp(image)
    .rotate()
    .resize(COTE_MAX, COTE_MAX, { fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 1 })
    .toBuffer({ resolveWithObject: true });
  const cote = Math.round(Math.min(info.width, info.height) * 0.24);
  const marge = Math.round(cote * 0.12);
  const cachet = await sharp(path.join(process.cwd(), "netlify", "assets", `cachet-${personnage}.png`)).resize(cote).toBuffer();
  return sharp(data)
    .composite([{ input: cachet, left: info.width - cote - marge, top: info.height - cote - marge }])
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer();
}
