import { REGLAGES, refusDuCode } from "../lib/caisse.mjs";
import { boutique, oublier, supabase } from "../lib/cartes.mjs";
import { empreinte, memeTexte, signer, verifier } from "../lib/jetons.mjs";
import { TRANSITIONS, completer } from "../lib/reglages.mjs";

const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });
const LIGNE = "config_djinn?id=eq.1";
const DUREE_H = 0.25;
const marque = (reglages) => empreinte(`réglages de la borne ${reglages.code_caisse}`); /* changer le code ferme les réglages ouverts */

/* Le brouillon de /admin reçoit le même style : le publier plus tard ne reviendra pas sur ce choix */
async function enregistrer(transition) {
  for (let essai = 0; essai < 3; essai++) {
    const [{ version, brouillon }] = await supabase(`${LIGNE}&select=version,brouillon`);
    const champs = { transition_ecrans: transition, ...brouillon && { brouillon: { ...brouillon, transition_ecrans: transition } } };
    const [ecrite] = await supabase(`${LIGNE}&version=eq.${version}`, { method: "PATCH", headers: { "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(champs) });
    if (ecrite) return;
  }
  throw new Error("réglages modifiés sans cesse par ailleurs");
}

/* Réglages rapides, sur la borne. POST : le code caisse ouvre l'accès pour un quart d'heure. PUT : le style de transition change. */
export default async (req, context) => {
  const demande = await req.json().catch(() => null);
  try {
    const { reglages } = await boutique();
    if (req.method === "POST") {
      /* Le code protège les réglages même quand le paiement en caisse est coupé dans /admin */
      const refus = await refusDuCode(demande?.code, { ...reglages, code_caisse_actif: true }, context, REGLAGES);
      return refus || repondre({ jeton: signer("b", DUREE_H, marque(reglages)), transition: completer(reglages).transition_ecrans });
    }
    const acces = verifier(demande?.jeton, "b");
    if (!acces || !memeTexte(acces.contenu, marque(reglages))) return repondre({ error: "Saisissez de nouveau le code de l'équipe." }, 401);
    if (!TRANSITIONS.includes(demande.transition)) return repondre({ error: "Style inconnu." }, 422);
    await enregistrer(demande.transition);
    oublier();
    return repondre({ transition: demande.transition });
  } catch (err) {
    console.error("Réglages de la borne :", err.message);
    return repondre({ error: "Enregistrement momentanément impossible." }, 503);
  }
};

export const config = {
  path: "/api/borne/reglages",
  method: ["POST", "PUT"],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
