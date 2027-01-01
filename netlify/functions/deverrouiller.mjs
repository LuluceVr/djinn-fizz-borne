import { lireAchat, nouvelAchat, ouvrirAcces } from "../lib/acces.mjs";
import { boutique } from "../lib/cartes.mjs";
import { refusDuCode } from "../lib/caisse.mjs";
import { formuleDemandee } from "../lib/catalogue.mjs";

/* « Réglé en caisse » : le code de l'équipe est vérifié ici, puis la borne reçoit un jeton signé pour la formule réglée. */
export default async (req, context) => {
  const demande = await req.json().catch(() => null);
  try {
    const donnees = await boutique();
    const formule = formuleDemandee(donnees, demande?.formule);
    if (!formule) return Response.json({ error: "Cette formule n'est plus en vente." }, { status: 404 });
    return await refusDuCode(demande?.code, donnees.reglages, context) || Response.json(ouvrirAcces(lireAchat(nouvelAchat(formule))));
  } catch (err) {
    console.error("Déverrouillage impossible :", err.message);
    return Response.json({ error: "Déverrouillage momentanément impossible." }, { status: 503 });
  }
};

export const config = {
  path: "/api/deverrouiller",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
