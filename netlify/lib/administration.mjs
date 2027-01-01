import { createHmac, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { memeTexte } from "./jetons.mjs";

/* Session /admin. La clé est dérivée par HKDF de UNLOCK_SECRET et de ADMIN_PASSWORD : changer le mot de passe invalide
   tous les jetons d'administration, sans toucher aux sessions des clients, signées avec une autre clé. */
const LIBELLE = "djinn-fizz/admin/v1";
const HEURES = 8;
export const LONGUEUR_MIN = 16;
const motDePasse = () => process.env.ADMIN_PASSWORD || "";
const secondes = () => Math.floor(Date.now() / 1000);

/* « », ou la raison pour laquelle /admin reste fermé */
export function fermeture() {
  if (!motDePasse()) return "L'administration n'est pas encore activée : le mot de passe n'est pas enregistré.";
  if (motDePasse().length < LONGUEUR_MIN) return `L'administration reste fermée : le mot de passe enregistré compte moins de ${LONGUEUR_MIN} caractères.`;
  return process.env.UNLOCK_SECRET ? "" : "L'administration n'est pas configurée.";
}

const cle = () => Buffer.from(hkdfSync("sha256", process.env.UNLOCK_SECRET, motDePasse(), LIBELLE, 32));
const signature = (corps) => createHmac("sha256", cle()).update(corps).digest();

export const bonMotDePasse = (saisi) => memeTexte(String(saisi ?? "").slice(0, 200), motDePasse());

export function ouvrirSession() {
  const fin = secondes() + HEURES * 3600;
  const corps = `a.${fin.toString(36)}.${randomBytes(9).toString("base64url")}`;
  return { jeton: `${corps}.${signature(corps).toString("base64url")}`, fin: fin * 1000 };
}

/* Renvoie la réponse de refus, ou null si la demande vient d'une session d'administration valable. */
export function refusAdmin(req) {
  const refus = (error) => Response.json({ error }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const ferme = fermeture();
  if (ferme) return refus(ferme);
  const [, corps, echeance, recue] = /^Bearer ((a\.[0-9a-z]{1,10})\.[\w-]{12})\.([\w-]{43})$/.exec(req.headers.get("authorization") || "") || [];
  const bonne = corps && timingSafeEqual(Buffer.from(recue, "base64url"), signature(corps));
  if (!bonne || parseInt(echeance.slice(2), 36) <= secondes()) return refus("Votre session est terminée. Reconnectez-vous.");
  return null;
}
