/* Langue de l'aperçu des cartes dans l'administration. L'administration reste en français : seule la carte change de langue.
   Même contrat que langue.js, sans sa relecture de la page. carte.js s'en sert sans le savoir. */
const Langue = (() => {
  "use strict";
  const RANG = { en: 0, es: 1 }, suites = [];
  let langue = "fr";
  return {
    get code() { return langue; },
    tr: (texte, valeurs = {}) => ((langue !== "fr" && TRADUCTIONS[texte]?.[RANG[langue]]) || texte).replace(/\{(\w+)\}/g, (tout, nom) => valeurs[nom] ?? tout),
    typo: (texte) => texte.replace(/ ([!?:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"),
    carte: (c) => ({ ...c, ...c.langues?.[langue] }),
    surChangement: (f) => suites.push(f),
    choisir(nouvelle) { langue = nouvelle; suites.forEach((f) => f()); }
  };
})();
const { tr, typo } = Langue;
const ecrire = (element, texte, valeurs) => { element.textContent = typo(tr(texte, valeurs)); return element; };
