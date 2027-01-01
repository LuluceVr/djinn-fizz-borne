import { HEURES_TELEPHONE } from "../lib/acces.mjs";
import { boutique, cartesBorne, cartesTelephone, publier, vitrine } from "../lib/cartes.mjs";
import { comptoirOuvert } from "../lib/comptoir.mjs";
import { completer } from "../lib/reglages.mjs";
import { etatReglement } from "../lib/sumup.mjs";

/* Réglages publics des Jeux Coquins et cartes d'essai. Les autres cartes ne sortent qu'avec un jeton signé. */
export default async (req, context) => {
  try {
    const { cartes, reglages } = await boutique();
    return Response.json({
      prix: Number(reglages.prix_jeu_eur),
      gratuites: Number(reglages.tours_gratuits) || 0,
      heuresAcces: HEURES_TELEPHONE,
      coffretAnime: completer(reglages).coffret_anime,
      codeCaisse: reglages.code_caisse_actif === true,
      sumup: etatReglement(reglages, context),
      comptoir: comptoirOuvert(reglages),
      surBorne: cartesBorne(cartes).length,
      surTelephone: cartesTelephone(cartes).length,
      cartes: vitrine(cartes).map(publier)
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Jeux indisponibles :", err.message);
    return Response.json({ error: "Les cartes sont momentanément indisponibles." }, { status: 503 });
  }
};

export const config = { path: "/api/jeux", method: "GET" };
