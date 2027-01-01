import { coordonnees } from "../lib/coordonnees.mjs";

/* Informations publiques de la boutique, affichées dès l'accueil. */
export default async () => Response.json(await coordonnees(), { headers: { "Cache-Control": "no-store" } });

export const config = { path: "/api/boutique", method: "GET" };
