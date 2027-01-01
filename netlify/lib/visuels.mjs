import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { supabase } from "./cartes.mjs";
import { cleValide } from "./catalogue.mjs";

/* Coffrets, costumes du Djinn et affiches envoyés depuis /admin. Ce que dit le navigateur ne compte pas : chaque image est
   ouverte ici, redessinée et réencodée en WebP, sans ses métadonnées, puis déposée dans un espace Supabase privé. */
export const POIDS_MAX = 4 * 1024 * 1024; /* une fonction Netlify accepte 6 Mo, encodage compris */
export const COTE_MAX = 4000;
const ESPACE = "visuels";
const JOUR_MS = 24 * 3600_000;

/* « min » : en dessous, l'image serait floue sur la borne */
const FORMATS = {
  coffret: { min: [350, 600], taille: { width: 840, height: 1440, fit: "cover" } },
  costume: { min: [400, 400], taille: { width: 760, height: 760, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } } },
  affiche: { min: [500, 600], taille: { width: 1800, height: 2400, fit: "inside", withoutEnlargement: true } }
};
export const USAGES = Object.keys(FORMATS);

const refuser = (message) => { throw Object.assign(new Error(message), { refus: true }); };

/* Les premiers octets, et non l'extension ou le type annoncé. Un SVG n'atteint ainsi jamais le décodeur. */
function formatReel(o) {
  if (o.length < 16) return null;
  if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) return "jpeg";
  if (o.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "png";
  return o.toString("latin1", 0, 4) === "RIFF" && o.toString("latin1", 8, 12) === "WEBP" ? "webp" : null;
}
/* PNG animé : son annonce « acTL » précède toujours l'image */
const pngAnime = (o) => { const i = o.indexOf("acTL"); return i > 0 && i < o.indexOf("IDAT"); };

export async function redessiner(octets, usage) {
  const { min, taille } = FORMATS[usage];
  if (octets.length > POIDS_MAX) refuser("Cette image est trop lourde : 4 Mo au plus.");
  const format = formatReel(octets);
  if (!format) refuser("Ce fichier n'est pas une photo JPEG, PNG ou WebP.");
  const options = { limitInputPixels: COTE_MAX * COTE_MAX, failOn: "error" };
  try {
    const { width, height, format: lu, pages = 1, orientation = 1 } = await sharp(octets, options).metadata();
    if (lu !== format) refuser("Ce fichier n'est pas une photo JPEG, PNG ou WebP.");
    if (pages > 1 || (format === "png" && pngAnime(octets))) refuser("Les images animées ne sont pas acceptées.");
    if (width > COTE_MAX || height > COTE_MAX) refuser(`Cette image est trop grande : ${COTE_MAX} pixels de côté au plus.`);
    const [l, h] = orientation > 4 ? [height, width] : [width, height];
    if (l < min[0] || h < min[1]) refuser(`Cette image est trop petite : au moins ${min[0]} × ${min[1]} pixels, contre ${l} × ${h} ici.`);
    return await sharp(octets, options).rotate().resize(taille).webp({ quality: 84 }).toBuffer();
  } catch (err) {
    if (err.refus) throw err;
    return refuser("Cette image est abîmée ou illisible."); /* décodage impossible */
  }
}

/* ================= SUPABASE STORAGE ================= */
async function stockage(chemin, { delai = 15_000, ...options } = {}) {
  const cle = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const base = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  return fetch(`${base}/storage/v1/object/${chemin}`, { ...options, headers: { apikey: cle, Authorization: `Bearer ${cle}`, ...options.headers }, signal: AbortSignal.timeout(delai) });
}

/* Le nom est tiré au sort ici : rien de ce qui vient du navigateur n'entre dans l'adresse */
export async function deposer(webp, usage) {
  const cle = `${usage}/${randomBytes(16).toString("hex")}.webp`;
  const res = await stockage(`${ESPACE}/${cle}`, { method: "POST", headers: { "Content-Type": "image/webp", "x-upsert": "false" }, body: webp });
  if (!res.ok) throw new Error(`Supabase Storage, dépôt : statut ${res.status}`);
  return cle;
}

/* null : image absente */
export async function lire(cle) {
  if (!cleValide(cle)) return null;
  const res = await stockage(`authenticated/${ESPACE}/${cle}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Supabase Storage, lecture : statut ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

export async function effacer(cles) {
  const prefixes = cles.filter((cle) => cleValide(cle));
  if (!prefixes.length) return;
  const res = await stockage(ESPACE, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefixes }) });
  if (!res.ok) throw new Error(`Supabase Storage, effacement : statut ${res.status}`);
}

/* Images envoyées puis abandonnées, ou remplacées : effacées après un jour. Si la liste des visuels ne se lit pas, rien ne part. */
export async function effacerOrphelins(maintenant = Date.now()) {
  const utilises = new Set((await supabase("medias?select=fichiers&order=id")).flatMap((m) => Object.values(m.fichiers)));
  const perdus = [];
  for (const usage of USAGES) {
    const res = await stockage(`list/${ESPACE}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefix: usage, limit: 1000, sortBy: { column: "created_at", order: "asc" } }) });
    if (!res.ok) throw new Error(`Supabase Storage, liste : statut ${res.status}`);
    for (const { name, created_at: depuis } of await res.json()) {
      const cle = `${usage}/${name}`;
      if (!utilises.has(cle) && maintenant - Date.parse(depuis) > JOUR_MS) perdus.push(cle);
    }
  }
  await effacer(perdus);
  return perdus.length;
}
