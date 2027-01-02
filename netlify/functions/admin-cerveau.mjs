import { refusAdmin } from "../lib/administration.mjs";
import { boutique, oublier, supabase } from "../lib/cartes.mjs";
import { GARDE_FOUS, contexteBoutique } from "../lib/cerveau.mjs";
import { controlerGuide, enregistrerGuide, lireGuides } from "../lib/guides.mjs";

const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });
const version = async () => (await supabase("config_djinn?id=eq.1&select=version"))[0]?.version;

/* GET : guides, ce que le Djinn sait de la boutique et du catalogue, règles verrouillées. PUT : un guide, aussitôt en vigueur ici,
   et sous 5 minutes dans Personal Shopper (son cache). « versionAvant » et « version » : la page peut ensuite encore publier ses réglages. */
export default async (req) => {
  const refus = refusAdmin(req);
  if (refus) return refus;
  try {
    if (req.method === "GET") return repondre({ guides: await lireGuides(), contexte: contexteBoutique(await boutique()), gardeFous: GARDE_FOUS });
    const { id, empreinte, ...recu } = Object(await req.json().catch(() => null));
    if (!Number.isSafeInteger(id) || !/^[0-9a-f]{32}$/.test(empreinte)) return repondre({ error: "Demande incomplète." }, 400);
    const { valeurs, erreurs } = controlerGuide({ id, ...recu });
    if (Object.keys(erreurs).length) return repondre({ error: "Certains champs sont à corriger.", erreurs }, 422);
    const versionAvant = await version();
    if (!await enregistrerGuide(id, empreinte, valeurs)) return repondre({ error: "Ce guide a changé entre-temps, ici ou dans Personal Shopper. Copiez votre texte, puis rechargez la page." }, 409);
    oublier();
    return repondre({ guides: await lireGuides(), versionAvant, version: await version() });
  } catch (err) {
    console.error("Cerveau du Djinn :", err.message);
    return repondre({ error: req.method === "GET" ? "La base ne répond pas. Réessayez dans un instant." : "Le guide n'a pas été enregistré. Réessayez dans un instant." }, 503);
  }
};

export const config = {
  path: "/api/admin/cerveau",
  method: ["GET", "PUT"],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
