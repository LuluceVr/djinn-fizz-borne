/* Langue de l'écran, commune à la borne et au téléphone. Les phrases françaises du code servent de clés : leurs
   versions anglaise et espagnole sont dans traductions.js. Sans traduction, le français s'affiche.
   « ecrire » retient la phrase posée dans un élément : changer de drapeau la réécrit, sans rien recharger. */
const Langue = (() => {
  "use strict";
  const RANG = { en: 0, es: 1 };
  const LOCALES = { fr: "fr-FR", en: "en-GB", es: "es-ES" };
  const ATTRIBUTS = ["aria-label", "placeholder", "alt", "title"];
  const suites = [];
  let langue = "fr";
  let choisie = false; /* un drapeau a été touché : le Djinn s'y tient, même si on lui écrit dans une autre langue */

  /* Une valeur peut être une fonction : elle est relue à chaque changement de langue (prix, heure, nom traduit) */
  function tr(texte, valeurs) {
    const phrase = (langue !== "fr" && TRADUCTIONS[texte]?.[RANG[langue]]) || texte;
    return valeurs ? phrase.replace(/\{(\w+)\}/g, (tout, nom) => {
      const v = valeurs[nom];
      return typeof v === "function" ? v() : v ?? tout;
    }) : phrase;
  }

  /* Espace insécable avant « ! ? : ; » : le signe ne passe jamais seul à la ligne */
  const typo = (texte) => texte.replace(/ ([!?:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

  function ecrire(element, texte, valeurs) {
    element.dataset.tr = texte;
    element.valeursTr = valeurs;
    element.textContent = typo(tr(texte, valeurs));
    return element;
  }

  const moment = (fin) => {
    const d = new Date(fin), heure = d.toLocaleTimeString(LOCALES[langue], { hour: "2-digit", minute: "2-digit", hour12: false });
    return `${d.toLocaleDateString(LOCALES[langue], { weekday: "long" })} ${langue === "es" ? "a las " : ""}${heure}`;
  };
  const euros = (n) => n.toLocaleString(LOCALES[langue], { style: "currency", currency: "EUR" });
  const carte = (c) => ({ ...c, ...c.langues?.[langue] });

  /* Textes écrits dans la page elle-même, relevés une fois au chargement */
  const fixes = [];
  const cle = (texte) => texte.replace(/\s+/g, " ").trim();
  {
    const marche = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (marche.nextNode()) {
      const n = marche.currentNode, source = cle(n.nodeValue);
      if (!TRADUCTIONS[source] || n.parentElement.closest("script, style, [data-langue]")) continue;
      const [avant] = /^\s*/.exec(n.nodeValue), [apres] = /\s*$/.exec(n.nodeValue), origine = n.nodeValue;
      fixes.push(() => { n.nodeValue = langue === "fr" ? origine : avant + tr(source) + apres; });
    }
    for (const nom of ATTRIBUTS) document.querySelectorAll(`[${nom}]`).forEach((e) => {
      const source = e.getAttribute(nom);
      if (TRADUCTIONS[source]) fixes.push(() => e.setAttribute(nom, tr(source)));
    });
  }

  function choisir(nouvelle) {
    if (!LOCALES[nouvelle] || nouvelle === langue) return;
    langue = nouvelle;
    document.documentElement.lang = langue;
    fixes.forEach((f) => f());
    document.querySelectorAll("[data-tr]").forEach((e) => ecrire(e, e.dataset.tr, e.valeursTr));
    document.querySelectorAll("[data-langue]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.langue === langue)));
    suites.forEach((f) => f());
  }
  document.querySelectorAll("[data-langue]").forEach((b) => b.addEventListener("click", () => {
    choisie = true;
    choisir(b.dataset.langue);
  }));
  const oublier = () => { choisie = false; choisir("fr"); }; /* client suivant : écran d'origine */

  return { tr, typo, ecrire, moment, euros, carte, choisir, oublier, surChangement: (f) => suites.push(f), get code() { return langue; }, get choisie() { return choisie; } };
})();
const { tr, typo, ecrire } = Langue;
