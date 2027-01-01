import { HEURES_TELEPHONE } from "../lib/acces.mjs";
import { boutique } from "../lib/cartes.mjs";
import { signer } from "../lib/jetons.mjs";
import { langueValide } from "../lib/langues.mjs";
import { VALIDITE_MINUTES, creer, etatReglement, nouvelleReference } from "../lib/sumup.mjs";

const refus = (statut, error) => Response.json({ error }, { status: statut });

/* Crée un paiement SumUp. Le prix vient de Supabase, jamais de la borne. */
export default async (req, context) => {
  try {
    const { reglages } = await boutique();
    if (etatReglement(reglages, context) !== "pret") return refus(403, "Le paiement par téléphone n'est pas activé.");
    const centimes = Math.round(Number(reglages.prix_jeu_eur) * 100);
    if (!(centimes >= 100 && centimes <= 10_000)) throw new Error("prix_jeu_eur hors limites (de 1 à 100 €)");

    const reference = nouvelleReference();
    const langue = langueValide((await req.json().catch(() => null))?.langue);
    const retour = `${new URL(req.url).origin}/merci?p=${signer("r", HEURES_TELEPHONE, `${reference}_${centimes}`)}${langue === "fr" ? "" : `&l=${langue}`}`;
    const { id, url } = await creer({ reference, centimes, retour });
    return Response.json({ url, suivi: signer("p", 1, `${id}_${centimes}`), prix: centimes / 100, secondes: VALIDITE_MINUTES * 60 });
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
