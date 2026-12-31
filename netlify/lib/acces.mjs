import { randomBytes } from "node:crypto";
import { cartesBorne, publier } from "./cartes.mjs";
import { signer } from "./jetons.mjs";

const HEURES_BORNE = 3;
export const HEURES_TELEPHONE = 24;

/* Ce que la borne reçoit une fois le jeu réglé, en caisse ou par SumUp. */
export function ouvrirAcces(cartes) {
  const numero = randomBytes(6).toString("base64url");
  return {
    jeton: signer("u", HEURES_BORNE, numero),
    telephone: signer("d", HEURES_TELEPHONE, numero),
    cartes: cartesBorne(cartes).map(publier)
  };
}
