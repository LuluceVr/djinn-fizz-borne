import { randomBytes } from "node:crypto";
import { cleDatee, clesPerimees, magasin, perimee } from "./temporaire.mjs";
import { empreinte } from "./jetons.mjs";

/* Code caisse et mot de passe de /admin : 5 essais par quart d'heure depuis une même connexion, 30 toutes connexions
   confondues. Chacun a son compteur : une attaque sur /admin ne bloque pas la caisse.
   L'essai est inscrit AVANT la vérification du code : en envoyer cent d'un coup ne sert à rien. */
const CAISSE = "essais-code";
export const ADMIN = "essais-admin";
export const REGLAGES = "essais-reglages"; /* icône de réglages de la borne : des clients curieux n'y bloquent pas la caisse */
const MINUTES = 15;
const PAR_CONNEXION = 5;
const EN_TOUT = 30;

export async function inscrireEssai(adresse, nom = CAISSE) {
  const essais = magasin(nom);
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
  for (const nom of [CAISSE, ADMIN, REGLAGES]) await Promise.all((await clesPerimees(nom)).map((cle) => magasin(nom).delete(cle)));
}
