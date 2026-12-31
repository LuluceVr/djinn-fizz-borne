import { ouvrirAcces } from "../lib/acces.mjs";
import { boutique } from "../lib/cartes.mjs";
import { refusDuCode } from "../lib/caisse.mjs";

/* « Réglé en caisse » : le code de l'équipe est vérifié ici, puis la borne reçoit ses cartes et un jeton signé. */
export default async (req, context) => {
  const demande = await req.json().catch(() => null);
  try {
    const { cartes, reglages } = await boutique();
    return await refusDuCode(demande?.code, reglages, context) || Response.json(ouvrirAcces(cartes));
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
