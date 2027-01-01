import { boutique } from "./cartes.mjs";

/* Adresse et horaires affichés sous le Djinn. Les colonnes de config_djinn (futur onglet « Boutique » de /admin)
   passent avant ces valeurs ; une colonne vide masque l'information. */
const PAR_DEFAUT = {
  adresse: "76, rue Saint-Denis, 75001 Paris",
  horaires: "7j/7, de 10 h à 2 h",
  horaires_en: "Open daily, 10 am to 2 am",
  horaires_es: "Todos los días, de 10:00 a 2:00"
};

export async function coordonnees() {
  const reglages = await boutique().then((b) => b.reglages, () => ({}));
  const lire = (nom) => String(reglages[nom] ?? PAR_DEFAUT[nom]).trim();
  const fr = lire("horaires");
  return { adresse: lire("adresse"), horaires: { fr, en: lire("horaires_en") || fr, es: lire("horaires_es") || fr } };
}
