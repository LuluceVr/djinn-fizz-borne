import { readFile } from "node:fs/promises";
import path from "node:path";
import { boutique } from "../lib/cartes.mjs";
import { affiches } from "../lib/catalogue.mjs";
import { demander } from "../lib/segmind.mjs";
import { lire } from "../lib/visuels.mjs";

const IMAGE = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

const refus = (statut, error) => Response.json({ error }, { status: statut });

/* Une affiche de la boutique est désignée par son seul nom de fichier, ou par son adresse si elle est visible dans /admin ;
   toute autre adresse est refusée. */
async function lireAffiche(cible) {
  const [, importee] = IMAGE.exec(cible) || [];
  if (importee) return importee;
  if (cible.startsWith("/visuels/affiche/")) {
    try {
      const { medias } = await boutique();
      return affiches(medias).some((a) => a.src === cible) ? (await lire(cible.slice("/visuels/".length)))?.toString("base64") : null;
    } catch (err) {
      console.error("Affiche de la boutique illisible :", err.message);
      return null;
    }
  }
  const nom = /^affiches\/([^/\\]+\.(?:jpe?g|png|webp))$/i.exec(cible)?.[1];
  if (!nom) return null;
  try {
    return (await readFile(path.join(process.cwd(), "public", "affiches", nom))).toString("base64");
  } catch {
    return null;
  }
}

/* Lance la création d'une affiche. La borne suit ensuite son avancement sur /api/affiche. */
export default async (req) => {
  let demande;
  try {
    demande = await req.json();
  } catch {
    return refus(400, "Requête invalide.");
  }
  const { selfieBase64, targetUrl, majeur, consentement } = demande || {};

  if (majeur !== true || consentement !== true) return refus(403, "L'accord de la personne photographiée est nécessaire.");
  const visage = IMAGE.exec(String(selfieBase64 || ""))?.[1];
  const affiche = await lireAffiche(String(targetUrl || ""));
  if (!visage || !affiche) return refus(400, "Photo ou affiche illisible.");

  try {
    return Response.json({ numero: await demander(visage, affiche) }, { status: 202 });
  } catch (err) {
    console.error("Demande d'affiche impossible :", err.message);
    return refus(502, "La création de l'affiche a échoué.");
  }
};

/* Chaque affiche est facturée : une borne n'en lance jamais autant, un abus oui. */
export const config = {
  path: "/api/faceswap",
  method: "POST",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
