import { inscrireEssai } from "./essais.mjs";
export { REGLAGES } from "./essais.mjs";
import { memeTexte } from "./jetons.mjs";

const SIX_CHIFFRES = /^[0-9]{6}$/;
const refus = (statut, error, suite) => Response.json({ error, ...suite }, { status: statut });

/* Le code de l'équipe, ou « » s'il est désactivé ou mal formé dans Supabase. */
export function codeAttendu(reglages) {
  const attendu = String(reglages.code_caisse ?? "").trim();
  return reglages.code_caisse_actif === true && SIX_CHIFFRES.test(attendu) ? attendu : "";
}

/* Vérifie le code saisi. Renvoie la réponse de refus, ou null si le code est bon. « compteur » : essais comptés à part. */
export async function refusDuCode(saisi, reglages, context, compteur) {
  const code = String(saisi ?? "").trim();
  if (!SIX_CHIFFRES.test(code)) return refus(400, "Le code compte 6 chiffres.");
  const attendu = codeAttendu(reglages);
  if (!attendu) return refus(403, "Le code caisse est désactivé.");

  const essai = await inscrireEssai(context.ip, compteur);
  if (!essai.permis) return refus(429, "Trop d'essais. Réessayez dans un quart d'heure.", { restants: 0 });
  if (!memeTexte(code, attendu)) return refus(401, "Code incorrect.", { restants: essai.restants });
  await essai.annuler();
  return null;
}
