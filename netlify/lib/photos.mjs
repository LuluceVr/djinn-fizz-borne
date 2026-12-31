import { randomBytes } from "node:crypto";
import { cleDatee, clesPerimees, magasin, perimee } from "./temporaire.mjs";

/* Photos du Studio : gardées le temps que le client scanne son QR code, puis effacées. */
export const DUREE_MINUTES = 60;

const NOM = "photos-temporaires";
const CLE_VALIDE = /^[0-9a-z]{6,8}-[A-Za-z0-9_-]{22}$/;

export async function deposer(jpeg) {
  const cle = cleDatee(DUREE_MINUTES, randomBytes(16).toString("base64url"));
  await magasin(NOM).set(cle, new Blob([jpeg], { type: "image/jpeg" }));
  return cle;
}

/* Renvoie null si la photo n'existe pas, a été effacée ou a dépassé son heure. */
export async function lire(cle) {
  if (!CLE_VALIDE.test(cle)) return null;
  if (perimee(cle)) {
    await effacer(cle);
    return null;
  }
  return magasin(NOM).get(cle, { type: "arrayBuffer" });
}

export async function effacer(cle) {
  if (CLE_VALIDE.test(cle)) await magasin(NOM).delete(cle);
}

export async function effacerPerimees() {
  const cles = await clesPerimees(NOM);
  await Promise.all(cles.map((cle) => magasin(NOM).delete(cle)));
  return cles.length;
}
