import { boutique } from "../lib/cartes.mjs";
import { comptoirOuvert, connecte, relever } from "../lib/comptoir.mjs";

const SANS_CACHE = { "Cache-Control": "no-store" };

/* Les montants à encaisser, pour le téléphone de l'équipe seulement. */
export default async (req) => {
  const demande = await req.json().catch(() => null);
  try {
    const { reglages } = await boutique();
    if (!comptoirOuvert(reglages) || !connecte(demande?.jeton, reglages)) return Response.json({ error: "Téléphone non connecté." }, { status: 403, headers: SANS_CACHE });
    const retour = `${new URL(req.url).origin}/caisse`;
    const iphone = /iPhone|iPad|iPod/.test(req.headers.get("user-agent") || "");
    return Response.json({ demandes: await relever({ retour, iphone }) }, { headers: SANS_CACHE });
  } catch (err) {
    console.error("Relevé des montants :", err.message);
    return Response.json({ error: "Relevé momentanément impossible." }, { status: 502, headers: SANS_CACHE });
  }
};

export const config = { path: "/api/comptoir/demandes", method: "POST" };
