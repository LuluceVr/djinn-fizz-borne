import { refusAdmin } from "../lib/administration.mjs";
import { boutique } from "../lib/cartes.mjs";
import { lireQuestion, lireReponse, ouvrirReponse, produitsDemandes } from "../lib/cerveau.mjs";
import { controlerGuide } from "../lib/guides.mjs";
import { permis } from "../lib/quotas.mjs";
import { controler } from "../lib/reglages.mjs";

const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });
const PAR_HEURE = 60;

/* Zone d'essai : même question, mêmes consignes et mêmes garde-fous que la borne, avec les textes de la page, même non
   enregistrés. Rien n'est écrit dans la base. */
export default async (req, context) => {
  const refus = refusAdmin(req);
  if (refus) return refus;
  const recu = await req.json().catch(() => null), question = lireQuestion(recu);
  if (!question.message) return repondre({ error: "Écrivez une question." }, 400);
  if (!(process.env.OPENROUTER_API_KEY || "").trim()) return repondre({ error: "L'IA n'est pas configurée." }, 503);
  const { valeurs, erreurs } = controler(recu.reglages);
  const guides = new Map();
  for (const g of Array.isArray(recu.guides) ? recu.guides.slice(0, 20) : []) {
    const controle = controlerGuide(g);
    Object.assign(erreurs, controle.erreurs);
    guides.set(g?.id, controle.valeurs);
  }
  if (Object.keys(erreurs).length) return repondre({ error: "Corrigez d'abord les champs signalés.", erreurs }, 422);
  if (!await permis("essai", PAR_HEURE, context?.ip)) return repondre({ error: "Trop d'essais pour l'instant. Réessayez plus tard." }, 429);
  try {
    const base = await boutique();
    const donnees = { ...base, reglages: { ...base.reglages, ...valeurs }, guides: base.guides.map((g) => ({ ...g, ...guides.get(g.id) })) };
    const produits = await produitsDemandes(question);
    return repondre({ reponse: await lireReponse(await ouvrirReponse(question, { donnees, produits }), question, { produits }), produits: produits?.length || 0 });
  } catch (err) {
    console.error("Zone d'essai :", err.message);
    return repondre({ error: "Le Djinn n'a pas répondu. Réessayez dans un instant." }, 502);
  }
};

export const config = {
  path: "/api/admin/essai",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
