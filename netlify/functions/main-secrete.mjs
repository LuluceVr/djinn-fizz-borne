import { jeuxPayes } from "../lib/acces.mjs";
import { boutique, publier } from "../lib/cartes.mjs";
import { cartesDesJeux, cartesTelephone, enGroupe, publierJeu } from "../lib/catalogue.mjs";
import { verifier } from "../lib/jetons.mjs";

const SANS_CACHE = { headers: { "Cache-Control": "no-store" } };

/* Page mobile : échange le jeton du QR code contre ses cartes (une main de Soirée, ou les jeux à deux de la formule).
   La formule est vérifiée ici, au chargement, puis à chaque distribution : les tirages restent possibles sans réseau. */
export default async (req) => {
  try {
    const acces = verifier((await req.json().catch(() => null))?.jeton, "ds");
    if (!acces) return Response.json({ error: "Ce QR code n'est plus valable." }, { status: 403 });
    const donnees = await boutique();
    const { cartes } = donnees;

    if (acces.type === "s") {
      /* « formule_jeu_cartes » ; avant l'étape 3, les numéros de cartes seuls */
      const numeros = acces.contenu.split("_").pop().split("-").map(Number);
      const main = numeros.map((id) => cartes.find((c) => c.id === id)).filter(Boolean);
      return Response.json({ sorte: "soiree", fin: acces.fin, cartes: main.map(publier) }, SANS_CACHE);
    }
    const jeux = jeuxPayes(acces, donnees);
    if (!jeux.length) return Response.json({ error: "La formule de ce QR code n'existe plus." }, { status: 403 });
    return Response.json({
      sorte: "duo", fin: acces.fin,
      jeux: jeux.map((j) => ({ ...publierJeu(j), groupe: enGroupe(j) })),
      cartes: cartesDesJeux(cartes, jeux, cartesTelephone).map(publier)
    }, SANS_CACHE);
  } catch (err) {
    console.error("Main secrète indisponible :", err.message);
    return Response.json({ error: "Les cartes sont momentanément indisponibles." }, { status: 503 });
  }
};

export const config = { path: "/api/main", method: "POST" };
