import { randomBytes } from "node:crypto";
import { FORMULE_ORIGINE, FORMULES } from "./catalogue.mjs";
import { signerJusque } from "./jetons.mjs";

const HEURES_BORNE = 3;
const secondes = () => Math.floor(Date.now() / 1000);

/* Ce qui est acheté : échéance, formule et jeux ouverts, fixés au moment où le paiement est demandé. Ce texte voyage dans
   chaque jeton signé, du paiement au tirage : changer ensuite la formule ne change pas un accès déjà vendu. */
export const nouvelAchat = (formule) => ecrireAchat({ fin: secondes() + formule.heures * 3600, formule: formule.id, jeux: formule.jeux });
const ecrireAchat = ({ fin, formule, jeux }) => `${fin.toString(36)}-${formule}-${jeux.join("_")}`;
const ACHAT = "([0-9a-z]{6})-(\\d+)-(\\d+(?:_\\d+)*)";
const jeuxDe = (liste) => liste.split("_").map(Number);
export function lireAchat(texte) {
  const [, fin, formule, jeux] = new RegExp(`^${ACHAT}$`).exec(texte) || [];
  return fin ? { fin: parseInt(fin, 36), formule: Number(formule), jeux: jeuxDe(jeux) } : null;
}

/* Jetons de paiement : « référence--centimes--achat ». Ceux d'avant l'étape 3, « référence_centimes », restent lus. */
export const ecrirePaiement = (reference, centimes, achat) => `${reference}--${centimes}--${achat}`;
export function lirePaiement({ contenu, fin }, type) {
  const [, reference, centimes, achat] = new RegExp(`^(.+)--(\\d+)--(${ACHAT})$`).exec(contenu) || [];
  if (reference) return { reference, centimes: Number(centimes), achat: lireAchat(achat) };
  const [, ancienne, montant] = /^(.+)_(\d+)$/.exec(contenu) || [];
  const [origine] = FORMULES;
  /* « r » portait l'échéance payée ; les autres non : 24 h à partir de la confirmation, comme alors */
  return { reference: ancienne, centimes: Number(montant), achat: { fin: type === "r" ? fin / 1000 : secondes() + origine.heures * 3600, formule: origine.id, jeux: origine.jeux } };
}

/* Ce que la borne reçoit une fois la formule réglée, en caisse ou par SumUp. Aucune carte : elle les demande une à une. */
export function ouvrirAcces({ fin, formule, jeux }) {
  const numero = randomBytes(6).toString("hex");
  return {
    jeton: signerJusque("u", Math.min(fin, secondes() + HEURES_BORNE * 3600), `${numero}-${ecrireAchat({ fin, formule, jeux })}`),
    telephone: jetonTelephone(numero, { fin, formule, jeux }),
    formule, jeux
  };
}
export const jetonTelephone = (numero, { fin, formule, jeux }) => signerJusque("d", fin, `${numero}-${formule}-${jeux.join("_")}`);

/* { formule, jeux, fin } d'un jeton « u » ou « d ». Sans numéro de formule : accès d'avant l'étape 3, aux quatre jeux.
   « fin » : échéance payée, en secondes ; jamais plus tard que ce qui a été payé. */
export function droits(acces) {
  const [, achat] = (acces.type === "u" && new RegExp(`^[0-9a-f]{12}-(${ACHAT})$`).exec(acces.contenu)) || [];
  if (achat) return lireAchat(achat);
  const [, formule, jeux] = (acces.type === "d" && /^[0-9a-f]{12}-(\d+)-(\d+(?:_\d+)*)$/.exec(acces.contenu)) || [];
  const [, inscrite] = (acces.type === "u" && /^[0-9a-f]{12}-([0-9a-z]{6})$/.exec(acces.contenu)) || [];
  const fin = inscrite ? parseInt(inscrite, 36) : acces.fin / 1000;
  return formule ? { formule: Number(formule), jeux: jeuxDe(jeux), fin } : { formule: FORMULE_ORIGINE, jeux: FORMULES[0].jeux, fin };
}

/* Les jeux qu'un accès ouvre vraiment : sa formule doit exister dans la base. Un jeu masqué depuis l'achat reste ouvert. */
export function jeuxPayes(acces, { jeux, formules }) {
  const { formule, jeux: ouverts } = droits(acces);
  return formules.some((f) => f.id === formule) ? jeux.filter((j) => ouverts.includes(j.id)) : [];
}
