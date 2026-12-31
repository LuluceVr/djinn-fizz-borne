import { getStore } from "@netlify/blobs";

/* Dépôts à durée limitée. L'échéance ouvre la clé (secondes, base 36) : le ménage n'a jamais besoin
   d'ouvrir un fichier pour savoir s'il est périmé. */
const secondes = () => Math.floor(Date.now() / 1000);

export const magasin = (nom) => getStore({ name: nom, consistency: "strong" });

export const cleDatee = (minutes, suite) => `${(secondes() + minutes * 60).toString(36)}-${suite}`;

export function perimee(cle) {
  const echeance = parseInt(cle.split("-", 1)[0], 36);
  return !(echeance > secondes());
}

export async function clesPerimees(nom) {
  const { blobs } = await magasin(nom).list();
  return blobs.map((b) => b.key).filter(perimee);
}
