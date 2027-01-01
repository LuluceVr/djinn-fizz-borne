import { randomBytes } from "node:crypto";
import { cartesBorne, publier } from "./cartes.mjs";
import { signer, signerJusque } from "./jetons.mjs";

const HEURES_BORNE = 3;
export const HEURES_TELEPHONE = 24;

/* Ce que la borne reçoit une fois le jeu réglé, en caisse ou par SumUp. L'échéance payée est fixée ici, une fois pour
   toutes : le jeton de la borne la porte aussi, pour que rien de ce qu'il distribue ne la dépasse. */
export function ouvrirAcces(cartes) {
  const numero = randomBytes(6).toString("hex");
  const fin = Math.floor(Date.now() / 1000) + HEURES_TELEPHONE * 3600;
  return {
    jeton: signer("u", HEURES_BORNE, `${numero}-${fin.toString(36)}`),
    telephone: signerJusque("d", fin, numero),
    cartes: cartesBorne(cartes).map(publier)
  };
}

/* Échéance payée, en secondes. Un jeton de borne d'avant cette règle s'arrête avec lui-même : jamais plus tard que payé. */
export function echeancePayee(acces) {
  const [, inscrite] = (acces.type === "u" && /^[0-9a-f]{12}-([0-9a-z]{6})$/.exec(acces.contenu)) || [];
  return inscrite ? parseInt(inscrite, 36) : acces.fin / 1000;
}
