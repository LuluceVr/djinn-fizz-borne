import { ecrirePaiement, nouvelAchat } from "../lib/acces.mjs";
import { boutique } from "../lib/cartes.mjs";
import { formuleDemandee, montant } from "../lib/catalogue.mjs";
import { signer } from "../lib/jetons.mjs";
import { demanderSolo, soloPret } from "../lib/sumup.mjs";

const ATTENTE_S = 300;
const refus = (statut, error, motif = "") => Response.json({ error, motif }, { status: statut });

/* « Payer sur le lecteur » : le montant de la formule s'affiche sur le SumUp Solo de la boutique. */
export default async (req) => {
  try {
    const donnees = await boutique();
    const { reglages } = donnees;
    if (!soloPret(reglages)) return refus(403, "Le lecteur de carte n'est pas activé.");
    const formule = formuleDemandee(donnees, (await req.json().catch(() => null))?.formule);
    if (!formule) return refus(404, "Cette formule n'est plus en vente.");
    const centimes = montant(formule, donnees);
    const numero = await demanderSolo(reglages.sumup_reader_id, centimes);
    return Response.json({ suivi: signer("l", 1, ecrirePaiement(numero, centimes, nouvelAchat(formule))), prix: centimes / 100, secondes: ATTENTE_S });
  } catch (err) {
    console.error("Envoi au lecteur Solo impossible :", err.message);
    const motif = { READER_BUSY: "occupe", READER_OFFLINE: "eteint" }[err.motif] || "";
    return refus(motif ? 409 : 503, "Le lecteur de carte ne répond pas.", motif);
  }
};

export const config = {
  path: "/api/solo",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
