/* Langues proposées par les drapeaux. Toute autre valeur reçue retombe sur le français. */
export const LANGUES = { fr: "français", en: "anglais", es: "espagnol" };
export const langueValide = (langue) => (typeof langue === "string" && Object.hasOwn(LANGUES, langue) ? langue : "fr");
