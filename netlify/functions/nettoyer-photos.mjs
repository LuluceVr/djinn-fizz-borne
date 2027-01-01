import { effacerDemandes } from "../lib/comptoir.mjs";
import { effacerEssais } from "../lib/essais.mjs";
import { effacerPerimees } from "../lib/photos.mjs";
import { effacerQuotas } from "../lib/quotas.mjs";
import { oublierAbandonnees } from "../lib/segmind.mjs";
import { effacerOrphelins } from "../lib/visuels.mjs";

/* Tous les quarts d'heure : photos dont l'heure est passée, et affiches jamais récupérées chez Segmind, essais de code caisse
   et de mot de passe, montants envoyés au téléphone de l'équipe, compteurs anti-abus passés. */
export default async () => {
  const [photos, abandonnees] = await Promise.all([effacerPerimees(), oublierAbandonnees(), effacerEssais(), effacerDemandes(), effacerQuotas()]);
  /* Une fois par nuit : les images envoyées dans /admin que plus aucune fiche n'utilise */
  const maintenant = new Date();
  if (maintenant.getUTCHours() === 3 && maintenant.getUTCMinutes() < 15) await effacerOrphelins().then((n) => { if (n) console.log(`Ménage : ${n} visuel(s) inutilisé(s)`); }, (err) => console.error("Visuels inutilisés, nouvel essai demain :", err.message));
  if (photos || abandonnees) console.log(`Ménage : ${photos} photo(s), ${abandonnees} demande(s) Segmind`);
};

export const config = { schedule: "*/15 * * * *" };
