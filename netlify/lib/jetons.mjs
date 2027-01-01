import { createHmac, timingSafeEqual } from "node:crypto";

/* Jetons signés : « type.échéance.contenu.signature ». Impossibles à fabriquer ou à prolonger sans UNLOCK_SECRET.
   Types : u = borne déverrouillée, d = jeu complet sur téléphone, s = main secrète de Soirée,
   p = paiement suivi par la borne, r = retour du téléphone qui a payé,
   t = montant envoyé au téléphone de l'équipe, c = téléphone de l'équipe connecté, l = lecteur SumUp Solo. */
const secondes = () => Math.floor(Date.now() / 1000);

export function empreinte(texte) {
  const secret = process.env.UNLOCK_SECRET;
  if (!secret) throw new Error("UNLOCK_SECRET manquant");
  return createHmac("sha256", secret).update(texte).digest("base64url").slice(0, 22);
}

export function memeTexte(a, b) {
  return timingSafeEqual(Buffer.from(empreinte(String(a))), Buffer.from(empreinte(String(b))));
}

export const signer = (type, heures, contenu) => signerJusque(type, secondes() + heures * 3600, contenu);

export function signerJusque(type, echeance, contenu) {
  const corps = `${type}.${echeance.toString(36)}.${contenu}`;
  return `${corps}.${empreinte(corps)}`;
}

/* Renvoie { type, contenu, fin } (fin en millisecondes), ou null si le jeton est faux, périmé ou d'un autre type. */
export function verifier(jeton, types) {
  const [, corps, type, echeance, contenu, signature] = /^(([a-z])\.([0-9a-z]+)\.([\w-]+))\.([\w-]{22})$/.exec(String(jeton || "")) || [];
  if (!corps || !types.includes(type) || !memeTexte(signature, empreinte(corps))) return null;
  const fin = parseInt(echeance, 36);
  return fin > secondes() ? { type, contenu, fin: fin * 1000 } : null;
}
