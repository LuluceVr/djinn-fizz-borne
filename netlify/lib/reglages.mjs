/* Réglages de la boutique, modifiables dans /admin : valeurs par défaut, contrôle avant enregistrement, et ce que la
   borne en reçoit. Une colonne vide ou absente reprend la valeur d'ici : la borne fonctionne même sans elle. */
export const PERSONNAGES_ACCUEIL = ["animateur", "jeux", "professeur", "voyant"];
const LANGUES = ["fr", "en", "es"];
export const AVERTISSEMENT_S = 30; /* compte à rebours affiché avant l'effacement, compris dans les délais ci-dessous */

const DEFAUTS = {
  prix_jeu_eur: 1.5,
  tours_gratuits: 3,
  qr_sumup_actif: true,
  code_caisse_actif: true,
  coffret_anime: true,
  inactivite_s: 210,
  inactivite_payee_s: 450,
  dictees_par_heure: 60,
  questions_par_heure: 120,
  voix_par_heure: 60,
  adresse: "76, rue Saint-Denis, 75001 Paris",
  horaires: "7j/7, de 10 h à 2 h",
  horaires_en: "Open daily, 10 am to 2 am",
  horaires_es: "Todos los días, de 10:00 a 2:00",
  accueils: {}
};

const erreur = (message) => { throw new Error(message); };
const oui = (v) => (typeof v === "boolean" ? v : erreur("Choisissez oui ou non."));
const entier = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : erreur(`Un nombre entier de ${min} à ${max}.`));
const texte = (max) => (v) => {
  if (typeof v !== "string") erreur("Texte attendu.");
  const net = v.replace(/\s+/g, " ").trim();
  return net.length <= max ? net : erreur(`${max} caractères au plus (${net.length} actuellement).`);
};
const delai = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : erreur(`De ${min / 60} à ${max / 60} minutes.`.replaceAll(".5", ",5")));

const CONTROLES = {
  prix_jeu_eur: (v) => (typeof v === "number" && v >= 1 && v <= 100 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6 ? Math.round(v * 100) / 100 : erreur("De 1 à 100 €, avec deux décimales au plus.")),
  tours_gratuits: entier(0, 20),
  qr_sumup_actif: oui,
  code_caisse_actif: oui,
  coffret_anime: oui,
  inactivite_s: delai(90, 900),
  inactivite_payee_s: delai(180, 1800),
  dictees_par_heure: entier(5, 600),
  questions_par_heure: entier(10, 1000),
  voix_par_heure: entier(5, 600),
  adresse: texte(120),
  horaires: texte(80),
  horaires_en: texte(80),
  horaires_es: texte(80),
  accueils(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) erreur("Textes d'accueil illisibles.");
    const nets = {};
    for (const nom of PERSONNAGES_ACCUEIL) for (const langue of LANGUES) {
      const phrase = texte(220)(v[nom]?.[langue] ?? "");
      if (phrase) (nets[nom] ||= {})[langue] = phrase;
    }
    return nets;
  }
};
export const CHAMPS = Object.keys(CONTROLES);

/* { valeurs, erreurs } : seuls les champs connus sont gardés, chaque refus est expliqué */
export function controler(recus) {
  const valeurs = {}, erreurs = {};
  for (const champ of CHAMPS) {
    if (!Object.hasOwn(Object(recus), champ)) continue;
    try { valeurs[champ] = CONTROLES[champ](recus[champ]); } catch (err) { erreurs[champ] = err.message; }
  }
  return { valeurs, erreurs };
}

/* Tous les champs, chacun avec sa valeur enregistrée ou celle par défaut */
export const completer = (reglages) => Object.fromEntries(CHAMPS.map((champ) => {
  const valeur = reglages?.[champ] ?? DEFAUTS[champ];
  return [champ, typeof DEFAUTS[champ] === "number" ? Number(valeur) : valeur];
}));

/* Le brouillon ne se voit que dans un aperçu Netlify : la borne de la boutique ne lit que les réglages publiés. */
export const estApercu = () => {
  const contexte = globalThis.Netlify?.context?.deploy?.context;
  return Boolean(contexte) && contexte !== "production";
};
export function enVigueur({ brouillon, ...publies }, apercu = estApercu()) {
  return apercu && brouillon ? { ...publies, ...controler(brouillon).valeurs } : publies;
}

/* Ce que la borne affiche dès l'accueil. Rien ici n'est confidentiel. */
export function pourLaBorne(reglages) {
  const r = completer(reglages);
  return {
    version: Number(reglages?.version) || 0,
    adresse: r.adresse.trim(),
    horaires: { fr: r.horaires.trim(), en: r.horaires_en.trim() || r.horaires.trim(), es: r.horaires_es.trim() || r.horaires.trim() },
    accueils: r.accueils,
    inactivite: { visite: r.inactivite_s, payee: r.inactivite_payee_s, avertissement: AVERTISSEMENT_S }
  };
}
