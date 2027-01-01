/* Langues proposées par les drapeaux. Toute autre valeur reçue retombe sur le français. */
export const LANGUES = { fr: "français", en: "anglais", es: "espagnol" };
export const langueValide = (langue) => (typeof langue === "string" && Object.hasOwn(LANGUES, langue) ? langue : "fr");

/* Tant qu'aucun drapeau n'est touché, un visiteur peut écrire dans sa langue. Le modèle la devine mal (il répond en
   français) : ces petits mots, propres à une seule langue, suffisent. « autre » : allemand, italien, portugais, néerlandais. */
const PETITS_MOTS = {
  fr: /^(?:je|j|vous|nous|les|une|est|suis|mon|mes|votre|vos|quel|quelle|quels|quelles|quoi|comment|pourquoi|pour|avec|dans|cette|et|bonjour|bonsoir|merci|oui|cherche|voudrais)$/,
  en: /^(?:the|are|am|my|you|your|what|which|how|can|could|would|for|with|and|this|hello|hi|yes|please|thanks|looking|want|we)$/,
  es: /^(?:el|los|las|soy|estoy|qué|cómo|cuál|cuáles|para|puede|hola|gracias|quiero|busco|tengo|usted|sí|algo|noche|y)$/,
  autre: /^(?:ich|sie|mir|wir|ist|das|der|die|für|und|ein|eine|einen|welche|welches|welcher|haben|bitte|danke|che|quale|quali|sono|vorrei|cosa|gli|della|per|ciao|grazie|você|uma|não|obrigado|olá|ik|een|het|wat|voor|welke)$/
};
const INDICES = { en: /\bI(?:['’]| (?:am|have|need|like|love)\b)/, es: /[¿¡ñ]/, autre: /[ßäöü]|[^\p{Script=Latin}\P{L}]/iu };
const mots = (texte) => texte.normalize("NFC").toLowerCase().match(/\p{L}+/gu) || [];

/* Messages du client, le dernier d'abord. « fr », « en », « es » ou « autre » ; null dans le doute : c'est alors la langue de l'écran. */
export function devinerLangue(messages) {
  for (const texte of messages) {
    const liste = mots(texte);
    const [premiere, seconde] = Object.entries(PETITS_MOTS)
      .map(([langue, motif]) => ({ langue, n: liste.filter((m) => motif.test(m)).length + (INDICES[langue]?.test(texte) ? 1 : 0) }))
      .sort((a, b) => b.n - a.n);
    if (premiere.n > seconde.n) return premiere.langue;
  }
  return null;
}
