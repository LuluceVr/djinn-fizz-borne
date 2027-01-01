import { boutique } from "../lib/cartes.mjs";
import { pourLaBorne } from "../lib/reglages.mjs";

/* Informations publiques de la boutique, affichées dès l'accueil. La borne les redemande toutes les 20 secondes :
   un nouveau numéro de version annonce des réglages à appliquer entre deux clients. */
export default async () => {
  const reglages = await boutique().then((b) => b.reglages, () => null);
  return Response.json(pourLaBorne(reglages), { headers: { "Cache-Control": "no-store" } });
};

export const config = { path: "/api/boutique", method: "GET" };
