import { randomBytes } from "node:crypto";
import { cleDatee, clesPerimees, magasin, perimee } from "./temporaire.mjs";
import { empreinte } from "./jetons.mjs";

/* Code caisse : 5 essais par quart d'heure depuis une même connexion, 30 toutes connexions confondues.
   L'essai est inscrit AVANT la vérification du code : en envoyer cent d'un coup ne sert à rien. */
const NOM = "essais-code";
const MINUTES = 15;
const PAR_CONNEXION = 5;
const EN_TOUT = 30;

export async function inscrireEssai(adresse) {
  const essais = magasin(NOM);
  const connexion = empreinte(`connexion ${adresse}`); /* l'adresse elle-même n'est pas conservée */
  const cle = cleDatee(MINUTES, `${connexion}.${randomBytes(6).toString("hex")}`);
  await essais.set(cle, "1");
  const cles = (await essais.list()).blobs.map((b) => b.key).filter((k) => !perimee(k));
  const siens = cles.filter((k) => k.includes(`-${connexion}.`)).length;
  const annuler = () => essais.delete(cle);
  if (siens > PAR_CONNEXION || cles.length > EN_TOUT) {
    await annuler(); /* un essai refusé ne prolonge pas l'attente */
    return { permis: false };
  }
  return { permis: true, restants: PAR_CONNEXION - siens, annuler };
}

export async function effacerEssais() {
  const cles = await clesPerimees(NOM);
  await Promise.all(cles.map((cle) => magasin(NOM).delete(cle)));
}
