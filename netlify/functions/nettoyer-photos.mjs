import { effacerDemandes } from "../lib/comptoir.mjs";
import { effacerEssais } from "../lib/essais.mjs";
import { effacerPerimees } from "../lib/photos.mjs";
import { oublierAbandonnees } from "../lib/segmind.mjs";

/* Tous les quarts d'heure : photos dont l'heure est passée, et affiches jamais récupérées chez Segmind, essais de code caisse,
   montants envoyés au téléphone de l'équipe. */
export default async () => {
  const [photos, abandonnees] = await Promise.all([effacerPerimees(), oublierAbandonnees(), effacerEssais(), effacerDemandes()]);
  if (photos || abandonnees) console.log(`Ménage : ${photos} photo(s), ${abandonnees} demande(s) Segmind`);
};

export const config = { schedule: "*/15 * * * *" };
