import { boutique, publier } from "../lib/cartes.mjs";
import { cartesBorne, cartesDesJeux, cartesTelephone, formulesEnVente, jeuxOuverts, publierFormule, publierJeu, vitrine } from "../lib/catalogue.mjs";
import { comptoirOuvert } from "../lib/comptoir.mjs";
import { completer } from "../lib/reglages.mjs";
import { etatReglement, soloPret } from "../lib/sumup.mjs";

/* Jeux, formules, réglages publics et cartes d'essai. Les autres cartes ne sortent qu'une à une, avec un jeton signé. */
export default async (req, context) => {
  try {
    const donnees = await boutique();
    const { cartes, reglages } = donnees;
    const jeux = jeuxOuverts(donnees);
    return Response.json({
      jeux: jeux.map((j) => publierJeu(j, donnees.medias)),
      formules: formulesEnVente(donnees).map((f) => publierFormule(f, donnees)),
      gratuites: Number(reglages.tours_gratuits) || 0,
      coffretAnime: completer(reglages).coffret_anime,
      codeCaisse: reglages.code_caisse_actif === true,
      sumup: etatReglement(reglages, context),
      comptoir: comptoirOuvert(reglages),
      solo: soloPret(reglages),
      surBorne: cartesDesJeux(cartes, jeux, cartesBorne).length,
      surTelephone: cartesDesJeux(cartes, jeux, cartesTelephone).length,
      cartes: vitrine(cartes, jeux).map(publier)
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Jeux indisponibles :", err.message);
    return Response.json({ error: "Les cartes sont momentanément indisponibles." }, { status: 503 });
  }
};

export const config = { path: "/api/jeux", method: "GET" };
