import { boutique } from "../lib/cartes.mjs";
import { comptoirOuvert, deposer } from "../lib/comptoir.mjs";
import { signer } from "../lib/jetons.mjs";
import { VALIDITE_MINUTES } from "../lib/sumup.mjs";

const MARGE_MINUTES = 2; /* carte présentée à la dernière minute : la borne attend encore la réponse */

/* « Payer auprès de l'équipe » : la borne envoie le montant au téléphone. Le prix vient de Supabase. */
export default async () => {
  try {
    const { reglages } = await boutique();
    if (!comptoirOuvert(reglages)) return Response.json({ error: "L'envoi au téléphone de l'équipe n'est pas activé." }, { status: 403 });
    const centimes = Math.round(Number(reglages.prix_jeu_eur) * 100);
    if (!(centimes >= 100 && centimes <= 10_000)) throw new Error("prix_jeu_eur hors limites (de 1 à 100 €)");
    const { cle, numero } = await deposer(centimes);
    return Response.json({ suivi: signer("t", 1, `${cle}_${centimes}`), numero, prix: centimes / 100, secondes: (VALIDITE_MINUTES + MARGE_MINUTES) * 60 });
  } catch (err) {
    console.error("Envoi du montant impossible :", err.message);
    return Response.json({ error: "L'envoi du montant est momentanément impossible." }, { status: 503 });
  }
};

export const config = {
  path: "/api/comptoir",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
