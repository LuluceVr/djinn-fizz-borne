import { ecrirePaiement, lireAchat, nouvelAchat } from "../lib/acces.mjs";
import { boutique } from "../lib/cartes.mjs";
import { formuleDemandee, montant } from "../lib/catalogue.mjs";
import { signer, signerJusque } from "../lib/jetons.mjs";
import { langueValide } from "../lib/langues.mjs";
import { VALIDITE_MINUTES, creer, etatReglement, nouvelleReference } from "../lib/sumup.mjs";

const refus = (statut, error) => Response.json({ error }, { status: statut });

/* Crée un paiement SumUp. La borne nomme une formule ; son prix TTC vient de Supabase. */
export default async (req, context) => {
  try {
    const donnees = await boutique();
    const { reglages } = donnees;
    if (etatReglement(reglages, context) !== "pret") return refus(403, "Le paiement par téléphone n'est pas activé.");
    const demande = await req.json().catch(() => null);
    const formule = formuleDemandee(donnees, demande?.formule);
    if (!formule) return refus(404, "Cette formule n'est plus en vente.");
    const centimes = montant(formule, donnees), achat = nouvelAchat(formule);

    const reference = nouvelleReference();
    const langue = langueValide(demande?.langue);
    const retour = `${new URL(req.url).origin}/merci?p=${signerJusque("r", lireAchat(achat).fin, ecrirePaiement(reference, centimes, achat))}${langue === "fr" ? "" : `&l=${langue}`}`;
    const { id, url } = await creer({ reference, centimes, retour });
    return Response.json({ url, suivi: signer("p", 1, ecrirePaiement(id, centimes, achat)), prix: centimes / 100, secondes: VALIDITE_MINUTES * 60 });
  } catch (err) {
    console.error("Création du paiement impossible :", err.message);
    return refus(503, "Le paiement par téléphone est momentanément indisponible.");
  }
};

export const config = {
  path: "/api/paiement",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
