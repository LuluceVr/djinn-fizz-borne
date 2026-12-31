import { refusDuCode } from "../lib/caisse.mjs";
import { boutique } from "../lib/cartes.mjs";
import { comptoirOuvert, connecter } from "../lib/comptoir.mjs";

/* Le téléphone de l'équipe s'identifie une fois avec le code caisse. */
export default async (req, context) => {
  const demande = await req.json().catch(() => null);
  try {
    const { reglages } = await boutique();
    const refus = await refusDuCode(demande?.code, reglages, context);
    if (refus) return refus;
    if (!comptoirOuvert(reglages)) return Response.json({ error: "La clé d'affiliation SumUp manque ou n'est pas la bonne." }, { status: 409 });
    return Response.json({ jeton: connecter(reglages) });
  } catch (err) {
    console.error("Connexion du téléphone impossible :", err.message);
    return Response.json({ error: "Connexion momentanément impossible." }, { status: 503 });
  }
};

export const config = {
  path: "/api/comptoir/connexion",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
