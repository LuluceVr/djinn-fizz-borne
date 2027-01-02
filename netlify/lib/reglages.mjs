/* Réglages de la boutique, modifiables dans /admin : valeurs par défaut, contrôle avant enregistrement, et ce que la
   borne en reçoit. Une colonne vide ou absente reprend la valeur d'ici : la borne fonctionne même sans elle. */
import { LONGUEURS, PERSONNALITES } from "./personnages.mjs";

export const PERSONNAGES_ACCUEIL = ["animateur", "jeux", "professeur", "voyant"];
const LANGUES = ["fr", "en", "es"];
export const TRANSITIONS = ["celeste", "glissement", "grimoire", "aucune"]; /* styles dessinés dans public/transitions.css */
export const AVERTISSEMENT_S = 30; /* compte à rebours affiché avant l'effacement, compris dans les délais ci-dessous */

const DEFAUTS = {
  tours_gratuits: 3,
  qr_sumup_actif: true,
  code_caisse_actif: true,
  tpe_solo_actif: false,
  coffret_anime: true,
  transition_ecrans: "celeste",
  relecture_s: 3,
  inactivite_s: 210,
  inactivite_payee_s: 450,
  dictees_par_heure: 60,
  questions_par_heure: 120,
  voix_par_heure: 60,
  nom_etablissement: "",
  rcs_siret: "",
  email_contact: "",
  telephone_contact: "",
  adresse: "76, rue Saint-Denis, 75001 Paris",
  horaires: "7j/7, de 10 h à 2 h",
  horaires_en: "Open daily, 10 am to 2 am",
  horaires_es: "Todos los días, de 10:00 a 2:00",
  services: "",
  accueils: {},
  personnalites: {}
};

const erreur = (message) => { throw new Error(message); };
const oui = (v) => (typeof v === "boolean" ? v : erreur("Choisissez oui ou non."));
const entier = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : erreur(`Un nombre entier de ${min} à ${max}.`));
const texte = (max) => (v) => {
  if (typeof v !== "string") erreur("Texte attendu.");
  const net = v.replace(/\s+/g, " ").trim();
  return net.length <= max ? net : erreur(`${max} caractères au plus (${net.length} actuellement).`);
};
/* Plusieurs lignes permises */
const paragraphe = (max) => (v) => {
  if (typeof v !== "string") erreur("Texte attendu.");
  const net = v.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  return net.length <= max ? net : erreur(`${max} caractères au plus (${net.length} actuellement).`);
};
const delai = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : erreur(`De ${min / 60} à ${max / 60} minutes.`.replaceAll(".5", ",5")));

const CONTROLES = {
  tours_gratuits: entier(0, 20),
  qr_sumup_actif: oui,
  code_caisse_actif: oui,
  tpe_solo_actif: oui,
  coffret_anime: oui,
  transition_ecrans: (v) => (TRANSITIONS.includes(v) ? v : erreur("Choisissez un style de la liste.")),
  relecture_s: entier(0, 15),
  inactivite_s: delai(90, 900),
  inactivite_payee_s: delai(180, 1800),
  dictees_par_heure: entier(5, 600),
  questions_par_heure: entier(10, 1000),
  voix_par_heure: entier(5, 600),
  nom_etablissement: texte(80),
  rcs_siret: texte(60),
  email_contact: (v) => {
    const net = texte(120)(v);
    return !net || /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(net) ? net : erreur("Cette adresse e-mail est incomplète.");
  },
  telephone_contact: (v) => {
    const net = texte(30)(v);
    return !net || (/^\+?[\d\s.()-]+$/.test(net) && net.replace(/\D/g, "").length >= 8) ? net : erreur("Un numéro de téléphone, par exemple 01 23 45 67 89.");
  },
  adresse: texte(120),
  horaires: texte(80),
  horaires_en: texte(80),
  horaires_es: texte(80),
  services: paragraphe(800),
  accueils(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) erreur("Textes d'accueil illisibles.");
    const nets = {};
    for (const nom of PERSONNAGES_ACCUEIL) for (const langue of LANGUES) {
      const phrase = texte(220)(v[nom]?.[langue] ?? "");
      if (phrase) (nets[nom] ||= {})[langue] = phrase;
    }
    return nets;
  },
  /* Un texte laissé tel quel n'est pas enregistré : il suivra une éventuelle retouche de celui d'origine */
  personnalites(v) {
    if (!v || typeof v !== "object" || Array.isArray(v)) erreur("Personnalités illisibles.");
    const nets = {};
    for (const [nom, origine] of Object.entries(PERSONNALITES)) for (const [champ, max] of Object.entries(LONGUEURS)) {
      const net = paragraphe(max)(v[nom]?.[champ] ?? "");
      if (net && net !== origine[champ]) (nets[nom] ||= {})[champ] = net;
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

/* Ce que la borne affiche dès l'accueil. Rien ici n'est confidentiel : ni le RCS, ni l'e-mail, ni le téléphone, ni les personnalités n'y sont. */
export function pourLaBorne(reglages) {
  const r = completer(reglages);
  return {
    version: Number(reglages?.version) || 0,
    adresse: r.adresse.trim(),
    horaires: { fr: r.horaires.trim(), en: r.horaires_en.trim() || r.horaires.trim(), es: r.horaires_es.trim() || r.horaires.trim() },
    accueils: r.accueils,
    relecture: r.relecture_s,
    transition: r.transition_ecrans,
    inactivite: { visite: r.inactivite_s, payee: r.inactivite_payee_s, avertissement: AVERTISSEMENT_S }
  };
}
