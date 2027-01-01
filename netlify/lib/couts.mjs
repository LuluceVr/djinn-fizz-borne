/* Modèles d'IA appelés par la borne, et leur coût estimé pour /admin. Un modèle changé ici change partout ;
   son tarif est alors à mettre à jour sur la même ligne.
   Tarifs publics relevés le 1er janvier 2027 (openrouter.ai et developers.openai.com), hors taxes, en dollars. */
export const MODELES = { tchat: "openai/gpt-4o-mini", dictee: "gpt-4o-mini-transcribe", voix: "tts-1" };
const TARIFS = { tchat: { entree: 0.15 / 1e6, sortie: 0.6 / 1e6 }, dictee: { minute: 0.003 }, voix: { caractere: 15 / 1e6 } };
const EUROS = 0.95; /* 1 $ = 0,945 € à la BCE le 31 décembre 2026, arrondi au-dessus */

const CARACTERES_PAR_JETON = 3.5; /* français */
const MOYENNES = { secondesDictee: 8, jetonsReponse: 130, echanges: 900, caracteresLus: 350 };

/* Coût moyen d'un appel, en euros. « consignes » : longueur réelle des consignes envoyées avec chaque question. */
export function couts(consignes) {
  const jetons = Math.round((consignes + MOYENNES.echanges) / CARACTERES_PAR_JETON);
  return {
    dictees_par_heure: { modele: MODELES.dictee, unite: MOYENNES.secondesDictee / 60 * TARIFS.dictee.minute * EUROS, base: `une dictée de ${MOYENNES.secondesDictee} secondes`, volume: ["1 minute de son", TARIFS.dictee.minute * EUROS] },
    questions_par_heure: { modele: MODELES.tchat, unite: (jetons * TARIFS.tchat.entree + MOYENNES.jetonsReponse * TARIFS.tchat.sortie) * EUROS, base: `une question au Conseil Expert, le plus coûteux, guides compris (environ ${Math.round(jetons / 100) * 100} jetons lus)`, volume: ["1 million de jetons lus, soit 3,5 millions de caractères", 1e6 * TARIFS.tchat.entree * EUROS] },
    voix_par_heure: { modele: MODELES.voix, unite: MOYENNES.caracteresLus * TARIFS.voix.caractere * EUROS, base: `une réponse de ${MOYENNES.caracteresLus} caractères`, volume: ["10 000 caractères lus", 1e4 * TARIFS.voix.caractere * EUROS] }
  };
}
