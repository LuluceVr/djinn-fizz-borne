import { bonMotDePasse, fermeture, ouvrirSession } from "../lib/administration.mjs";
import { ADMIN, inscrireEssai } from "../lib/essais.mjs";

const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });

/* Ouvre une session d'administration de 8 heures. */
export default async (req, context) => {
  const ferme = fermeture();
  if (ferme) return repondre({ error: ferme }, 503);
  const saisi = (await req.json().catch(() => null))?.motDePasse;
  if (typeof saisi !== "string" || !saisi) return repondre({ error: "Saisissez le mot de passe." }, 400);
  try {
    const essai = await inscrireEssai(context.ip, ADMIN);
    if (!essai.permis) return repondre({ error: "Trop d'essais. Réessayez dans un quart d'heure." }, 429);
    if (!bonMotDePasse(saisi)) {
      const n = essai.restants;
      return repondre({ error: `Mot de passe incorrect.${n > 0 ? ` Encore ${n} essai${n > 1 ? "s" : ""}.` : " C'était le dernier essai avant un quart d'heure."}` }, 401);
    }
    await essai.annuler();
    return repondre(ouvrirSession());
  } catch (err) {
    /* Sans compteur d'essais, aucune porte ne s'ouvre */
    console.error("Connexion à l'administration impossible :", err.message);
    return repondre({ error: "Connexion momentanément impossible." }, 503);
  }
};

export const config = {
  path: "/api/admin/connexion",
  method: "POST",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
