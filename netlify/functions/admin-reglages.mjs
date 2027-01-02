import { refusAdmin } from "../lib/administration.mjs";
import { codeAttendu } from "../lib/caisse.mjs";
import { boutique, oublier, supabase } from "../lib/cartes.mjs";
import { consignes } from "../lib/cerveau.mjs";
import { couts } from "../lib/couts.mjs";
import { PERSONNALITES } from "../lib/personnages.mjs";
import { completer, controler, estApercu } from "../lib/reglages.mjs";

/* Les consignes les plus longues : celles du Conseil Expert, avec les guides de la boutique */
const estimer = async () => couts(await boutique().then((donnees) => consignes("professeur", { langue: "fr", fixee: true, donnees }).length, () => 20_000));

const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });
const LIGNE = "config_djinn?id=eq.1";
const CONFLIT = "Les réglages ont changé entre-temps, sur un autre appareil. Rechargez la page avant d'enregistrer.";

/* Le code caisse n'est jamais renvoyé : seulement s'il existe et s'il est utilisable. */
const montrer = (ligne) => ({
  version: ligne.version,
  apercu: estApercu(),
  modifie: ligne.modifie_le,
  publies: completer(ligne),
  brouillon: ligne.brouillon ? { ...completer(ligne), ...controler(ligne.brouillon).valeurs } : null,
  origine: PERSONNALITES,
  codeDefini: codeAttendu({ ...ligne, code_caisse_actif: true }) !== ""
});

/* « version=eq.… » : un enregistrement fait depuis une page ouverte avant le dernier changement est refusé, pas écrasé. */
async function ecrire(version, champs) {
  const [ligne] = await supabase(`${LIGNE}&version=eq.${version}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(champs)
  });
  oublier();
  return ligne ? repondre(montrer(ligne)) : repondre({ error: CONFLIT }, 409);
}

/* GET : réglages publiés et brouillon. PUT, selon « action » :
   brouillon (garder sans publier), publier, abandonner (jeter le brouillon), code (nouveau code caisse, aussitôt actif). */
export default async (req) => {
  const refus = refusAdmin(req);
  if (refus) return refus;
  try {
    if (req.method === "GET") {
      const [ligne] = await supabase(`${LIGNE}&select=*`);
      return ligne ? repondre({ ...montrer(ligne), couts: await estimer() }) : repondre({ error: "Aucun réglage dans la base." }, 404);
    }
    const demande = await req.json().catch(() => null);
    const { action, version } = demande || {};
    if (!Number.isSafeInteger(version)) return repondre({ error: "Demande incomplète." }, 400);

    if (action === "abandonner") return await ecrire(version, { brouillon: null });
    if (action === "code") {
      const code = String(demande.code ?? "");
      if (!/^[0-9]{6}$/.test(code)) return repondre({ error: "Le code compte 6 chiffres." }, 422);
      if (/^(\d)\1{5}$/.test(code) || "01234567890".includes(code) || "09876543210".includes(code)) return repondre({ error: "Ce code se devine trop facilement." }, 422);
      return await ecrire(version, { code_caisse: code });
    }
    if (action !== "brouillon" && action !== "publier") return repondre({ error: "Action inconnue." }, 400);
    const { valeurs, erreurs } = controler(demande.reglages);
    if (Object.keys(erreurs).length) return repondre({ error: "Certains champs sont à corriger.", erreurs }, 422);
    if (!Object.keys(valeurs).length) return repondre({ error: "Aucun réglage reçu." }, 400);
    return await ecrire(version, action === "publier" ? { ...valeurs, brouillon: null } : { brouillon: valeurs });
  } catch (err) {
    console.error("Réglages de l'administration :", err.message);
    return repondre({ error: "La base ne répond pas. Rechargez la page pour vérifier vos réglages, puis réessayez." }, 503);
  }
};

export const config = {
  path: "/api/admin/reglages",
  method: ["GET", "PUT"],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
