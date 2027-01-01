import { ecrirePaiement, nouvelAchat } from "../lib/acces.mjs";
import { boutique } from "../lib/cartes.mjs";
import { formuleDemandee, montant } from "../lib/catalogue.mjs";
import { comptoirOuvert, deposer } from "../lib/comptoir.mjs";
import { signer } from "../lib/jetons.mjs";
import { VALIDITE_MINUTES } from "../lib/sumup.mjs";

const MARGE_MINUTES = 2; /* carte présentée à la dernière minute : la borne attend encore la réponse */

/* « Payer auprès de l'équipe » : la borne envoie le montant au téléphone. Le prix vient de Supabase. */
export default async (req) => {
  try {
    const donnees = await boutique();
    const { reglages } = donnees;
    if (!comptoirOuvert(reglages)) return Response.json({ error: "L'envoi au téléphone de l'équipe n'est pas activé." }, { status: 403 });
    const formule = formuleDemandee(donnees, (await req.json().catch(() => null))?.formule);
    if (!formule) return Response.json({ error: "Cette formule n'est plus en vente." }, { status: 404 });
    const centimes = montant(formule, donnees);
    const { cle, numero } = await deposer(centimes);
    return Response.json({ suivi: signer("t", 1, ecrirePaiement(cle, centimes, nouvelAchat(formule))), numero, prix: centimes / 100, secondes: (VALIDITE_MINUTES + MARGE_MINUTES) * 60 });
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
