/* Jeux, formules, TVA et cartes : valeurs d'origine, contrôles avant enregistrement, et ce que la borne en reçoit.
   Rien n'est jamais supprimé : un jeu, une formule ou une carte se masque. Un accès déjà vendu reste ainsi valable. */
export const NIVEAUX = ["Tendre", "Complice", "Audacieux"];
const SUR_BORNE = ["Tendre", "Complice"]; /* les Audacieuses ne s'affichent jamais sur l'écran public */
const LANGUES = ["en", "es"];
const SENS = ["Toucher", "Ouie", "Vue", "Odorat", "Gout"];
export const ICONES = ["ico-roue", "ico-duel", "ico-toucher", "ico-soiree", "ico-jeux", "ico-complice", "ico-etoile", "ico-horoscope", "ico-musique", "ico-ouie"];
export const LONGUEUR_CARTE = 156; /* au-delà, le texte ne tient plus sur une carte 7:12 */

/* Chaque mécanique a son écran sur la borne. « options » : réglages propres, [défaut, minimum, maximum]. */
export const MECANIQUES = {
  roue: { icone: "ico-roue", options: { etoiles: [3, 1, 10] } },
  duel: { icone: "ico-duel", options: { jokers: [1, 0, 5] } },
  sens: { icone: "ico-toucher", options: {} },
  pioche: { icone: "ico-jeux", options: {} },
  soiree: { icone: "ico-soiree", options: { cartes_par_main: [5, 3, 8] } }
};
export const enGroupe = (jeu) => jeu.mecanique === "soiree";
export const option = (jeu, nom) => jeu.reglages?.[nom] ?? MECANIQUES[jeu.mecanique].options[nom][0];

/* ================= CATALOGUE D'ORIGINE ================= */
/* Les mêmes lignes que sources/base/etape-3.sql : la borne joue avec elles si la copie de secours date d'avant. */
const jeu = (id, mecanique, joueurs, textes) => ({
  id, mecanique, icone: MECANIQUES[mecanique].icone, joueurs_min: joueurs[0], joueurs_max: joueurs[1], paquet: "Classique", niveaux: NIVEAUX,
  reglages: Object.fromEntries(Object.entries(MECANIQUES[mecanique].options).map(([nom, [defaut]]) => [nom, defaut])), gratuit: false, actif: true, ordre: id, revision: 1, ...textes
});
export const JEUX = [
  jeu(1, "roue", [2, 2], {
    titre: "La Roue des Désirs", titre_en: "The Wheel of Desires", titre_es: "La Rueda de los Deseos",
    accroche: "Laissez l'astrolabe choisir, du tendre au complice.", accroche_en: "Let the astrolabe choose, from tender to playful.", accroche_es: "Deje que el astrolabio elija, de lo tierno a lo cómplice.",
    regles: ["Tournez la roue : elle choisit l'intensité de la carte.", "Défi relevé : une étoile. Trois étoiles ouvrent le palier suivant.", "Une carte ne vous tente pas ? Passez, sans rien perdre."],
    regles_en: ["Spin the wheel: it chooses how intense the card is.", "Challenge met: one star. Three stars open the next level.", "A card doesn't tempt you? Skip it, you lose nothing."],
    regles_es: ["Gire la rueda: ella elige la intensidad de la carta.", "Reto superado: una estrella. Tres estrellas abren el nivel siguiente.", "¿Una carta no le tienta? Pase, sin perder nada."]
  }),
  jeu(2, "duel", [2, 2], {
    titre: "Action ou Vérité", titre_en: "Truth or Dare", titre_es: "Verdad o Reto",
    accroche: "Lune contre Soleil : qui osera le plus ?", accroche_en: "Moon versus Sun: who will dare the most?", accroche_es: "Luna contra Sol: ¿quién se atreverá a más?",
    regles: ["Chacun son tour, choisissez Action ou Vérité.", "Chaque carte jouée rapporte un point. Esquiver une Vérité impose une Action.", "Un joker chacun permet de passer son tour. Une Action peut toujours être refusée."],
    regles_en: ["Take turns choosing Truth or Dare.", "Each card played earns a point. Dodging a Truth means a Dare.", "One joker each lets you skip a turn. A Dare can always be refused."],
    regles_es: ["Por turnos, elijan Verdad o Reto.", "Cada carta jugada da un punto. Esquivar una Verdad obliga a un Reto.", "Un comodín cada uno permite pasar el turno. Un Reto siempre se puede rechazar."]
  }),
  jeu(3, "sens", [2, 2], {
    titre: "Le Défi des 5 Sens", titre_en: "The 5 Senses Challenge", titre_es: "El Reto de los 5 Sentidos",
    accroche: "Toucher, ouïe, vue, odorat, goût : lequel réveiller d'abord ?", accroche_en: "Touch, hearing, sight, smell, taste: which to awaken first?", accroche_es: "Tacto, oído, vista, olfato, gusto: ¿cuál despertar primero?",
    regles: ["Choisissez le sens à éveiller.", "Actions et Vérités alternent pour chaque sens.", "Une carte ne vous tente pas ? Passez et changez de sens."],
    regles_en: ["Choose the sense to awaken.", "Dares and Truths alternate for each sense.", "A card doesn't tempt you? Skip it and change sense."],
    regles_es: ["Elija el sentido que quiere despertar.", "Retos y Verdades se alternan en cada sentido.", "¿Una carta no le tienta? Pase y cambie de sentido."]
  }),
  jeu(4, "soiree", [3, 6], {
    titre: "Soirée à plusieurs", titre_en: "Party Night", titre_es: "Noche en Grupo",
    accroche: "Des cartes secrètes sur le téléphone de chacun.", accroche_en: "Secret cards on everyone's phone.", accroche_es: "Cartas secretas en el móvil de cada uno.",
    regles: ["Entrez les prénoms, puis chacun scanne son QR code.", "Chacun reçoit 5 cartes secrètes sur son téléphone.", "À tour de rôle, jouez une carte puis défaussez-la. Toute carte peut être refusée."],
    regles_en: ["Enter the names, then each player scans their QR code.", "Each player receives 5 secret cards on their phone.", "Take turns playing a card, then discard it. Any card can be refused."],
    regles_es: ["Escriban los nombres y cada uno escanea su código QR.", "Cada uno recibe 5 cartas secretas en su móvil.", "Por turnos, jueguen una carta y descártenla. Cualquier carta se puede rechazar."]
  })
];
export const TAUX = [
  { id: 1, libelle: "Taux normal", taux: 20, actif: true, revision: 1 },
  { id: 2, libelle: "Taux réduit", taux: 5.5, actif: true, revision: 1 }
];
/* Formule des accès vendus avant l'étape 3 : leurs jetons n'en portent pas le numéro */
export const FORMULE_ORIGINE = 1;
export const FORMULES = [{
  id: FORMULE_ORIGINE, titre: "Les quatre jeux", titre_en: "All four games", titre_es: "Los cuatro juegos",
  prix_eur: 1.5, prix_ttc: true, taux_tva_id: 1, jeux: [1, 2, 3, 4], heures: 24, actif: true, ordre: 1, revision: 1
}];

/* ================= CARTES D'UN JEU ================= */
/* Les poppers ont une contre-indication médicale : jamais sous forme de jeu, même si une carte est activée à la main. */
const jouable = (c) => !/poppers/i.test(`${c.texte} ${c.suggestion_boutique}`);
const TELEPHONE_SEUL = new Set([52, 55]); /* avant la colonne « telephone_seul » */
export const surTelephoneSeulement = (c) => c.niveau === "Audacieux" || (c.telephone_seul ?? TELEPHONE_SEUL.has(c.id));
/* Cartes à deux qui se jouent aussi en groupe, avant la colonne « jouable_groupe » : des questions sans partenaire. */
const A_DEUX = /partenaire|couple|à deux|ensemble|notre|rencontre|séparés|l'autre|chambre|petit-déjeuner|\blui\b|vos ébats|vous deviez/i;
export const aDeux = (c) => c.public_cible !== "groupe";
export const auGroupe = (c) => !aDeux(c) || (c.jouable_groupe ?? (c.type === "Verite" && !A_DEUX.test(c.texte)));

const duJeu = (cartes, jeu) => cartes.filter((c) => c.active !== false && jouable(c) && (c.paquet ?? "Classique") === jeu.paquet && jeu.niveaux.includes(c.niveau));
/* « telephone » : toutes les cartes à deux du jeu ; « borne » : sans celles réservées au téléphone */
export const cartesTelephone = (cartes, jeu) => (enGroupe(jeu) ? [] : duJeu(cartes, jeu).filter(aDeux));
export const cartesBorne = (cartes, jeu) => cartesTelephone(cartes, jeu).filter((c) => !surTelephoneSeulement(c));
/* Soirée : d'abord les cartes écrites pour un groupe, puis celles à deux qui s'y prêtent */
export const cartesGroupe = (cartes, jeu) => duJeu(cartes, jeu).filter((c) => !aDeux(c));
export const cartesAppoint = (cartes, jeu) => duJeu(cartes, jeu).filter((c) => aDeux(c) && auGroupe(c));

const sansDoublon = (cartes) => [...new Map(cartes.map((c) => [c.id, c])).values()];
export const cartesDesJeux = (cartes, jeux, lieu = cartesTelephone) => sansDoublon(jeux.flatMap((j) => lieu(cartes, j)));

/* Seules cartes remises sans paiement : pour chaque paquet, une Action et une Vérité par sens, les plus tendres. */
export function vitrine(cartes, jeux) {
  const choisies = new Map();
  for (const c of cartesDesJeux(cartes, jeux, cartesBorne).sort((a, b) => (b.niveau === "Tendre") - (a.niveau === "Tendre"))) {
    const cle = `${c.paquet ?? "Classique"}-${c.sens_ou_zone}-${c.type}`;
    if (!choisies.has(cle)) choisies.set(cle, c);
  }
  return [...choisies.values()];
}

/* ================= PRIX ET TVA ================= */
/* Tout en centimes. Le client paie toujours le prix TTC, même si la formule a été saisie hors taxes. */
export function prix(formule, taux) {
  const t = Number(taux?.taux) || 0;
  const saisi = Math.round(Number(formule.prix_eur) * 100);
  const ttc = formule.prix_ttc === false ? Math.round(saisi * (1 + t / 100)) : saisi;
  const ht = formule.prix_ttc === false ? saisi : Math.round(ttc / (1 + t / 100));
  return { ttc, ht, tva: ttc - ht, taux: t };
}
export const tauxDe = (formule, taux) => taux.find((t) => t.id === formule.taux_tva_id);

const parOrdre = (a, b) => a.ordre - b.ordre || a.id - b.id;
export const jeuxOuverts = ({ jeux }) => jeux.filter((j) => j.actif).sort(parOrdre);
/* Formules en vente : actives, et qui ouvrent au moins un jeu visible */
export function formulesEnVente({ jeux, formules }) {
  const visibles = new Set(jeux.filter((j) => j.actif).map((j) => j.id));
  return formules.filter((f) => f.actif).sort(parOrdre).map((f) => ({ ...f, jeux: f.jeux.filter((id) => visibles.has(id)) })).filter((f) => f.jeux.length);
}
/* La formule demandée par la borne. Sans numéro (page restée ouverte pendant la mise à jour) : la première en vente. */
export function formuleDemandee(catalogue, id) {
  const liste = formulesEnVente(catalogue);
  return id === undefined || id === null ? liste[0] : liste.find((f) => f.id === id);
}
export function montant(formule, catalogue) {
  const { ttc } = prix(formule, tauxDe(formule, catalogue.taux));
  if (!(ttc >= 100 && ttc <= 10_000)) throw new Error(`prix de la formule ${formule.id} hors limites (de 1 à 100 €)`);
  return ttc;
}

/* ================= VISUELS ================= */
/* « medias » : coffrets, costumes et affiches. Une image envoyée a un nom tiré au sort par le serveur (visuels.mjs) ; une
   affiche livrée avec la borne est désignée par son fichier. */
export const POSES = ["ferme", "ouvert", "reflexion", "clindoeil", "emerveille"];
const POSES_OBLIGATOIRES = ["ferme", "ouvert"]; /* la bouche du Djinn qui parle */
export const USAGES = ["coffret", "costume", "affiche"];
const CLE = /^(coffret|costume|affiche)\/[0-9a-f]{32}\.webp$/;
export const LIVREE = /^affiches\/[\w-]+\.(?:jpe?g|png|webp)$/i;
export const cleValide = (cle, usage = null) => typeof cle === "string" && CLE.test(cle) && (!usage || cle.startsWith(`${usage}/`));
const adresse = (cle) => (LIVREE.test(cle) ? cle : `/visuels/${cle}`);
const rangs = (a, b) => a.ordre - b.ordre || a.id - b.id;

export const affiches = (medias) => medias.filter((m) => m.usage === "affiche" && m.actif).sort(rangs).map((m) => ({ title: m.titre, src: adresse(m.fichiers.image) }));
function coffretDe(jeu, medias) {
  const m = medias.find((x) => x.id === jeu.coffret_id && x.usage === "coffret" && x.actif);
  return m ? { image: adresse(m.fichiers.image), avecTitre: m.avec_titre === true } : null;
}

/* « mois-jour » à l'heure de la boutique */
const jourDeParis = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", month: "2-digit", day: "2-digit" }).formatToParts(date).filter((p) => p.type !== "literal").map((p) => p.value).join("-");
const enSaison = ({ debut, fin }, jour) => !debut || (debut <= fin ? jour >= debut && jour <= fin : jour >= debut || jour <= fin); /* Noël passe le Nouvel An */
/* Un costume de saison passe avant un costume permanent ; à égalité, le premier de la liste. Sans costume : images d'origine. */
export function costumesDuJour(medias, date = new Date()) {
  const jour = jourDeParis(date), portes = {};
  for (const m of medias.filter((x) => x.usage === "costume" && x.actif && enSaison(x, jour)).sort((a, b) => Boolean(b.debut) - Boolean(a.debut) || rangs(a, b))) {
    portes[m.personnage] ||= Object.fromEntries(POSES.map((pose) => [pose, adresse(m.fichiers[pose] || m.fichiers.ferme)]));
  }
  return portes;
}

/* ================= CE QUE LA BORNE REÇOIT ================= */
const langues = (ligne, champs) => Object.fromEntries(["fr", ...LANGUES].map((l) => [l, Object.fromEntries(champs.map((champ) => {
  const traduit = l === "fr" ? null : ligne[`${champ}_${l}`];
  return [champ, traduit?.length ? traduit : ligne[champ]];
}))]));
export const publierJeu = (j, medias = []) => ({
  id: j.id, mecanique: j.mecanique, icone: j.icone, joueurs: [j.joueurs_min, j.joueurs_max], paquet: j.paquet, niveaux: j.niveaux, gratuit: j.gratuit === true, coffret: coffretDe(j, medias),
  reglages: Object.fromEntries(Object.keys(MECANIQUES[j.mecanique].options).map((nom) => [nom, option(j, nom)])),
  textes: langues(j, ["titre", "accroche", "regles"])
});
export function publierFormule(f, { jeux, taux, cartes }) {
  const ouverts = jeux.filter((j) => f.jeux.includes(j.id));
  return {
    id: f.id, prix: prix(f, tauxDe(f, taux)).ttc / 100, heures: f.heures, jeux: f.jeux, textes: langues(f, ["titre"]),
    surBorne: cartesDesJeux(cartes, ouverts, cartesBorne).length, surTelephone: cartesDesJeux(cartes, ouverts).length
  };
}

/* ================= CONTRÔLES AVANT ENREGISTREMENT ================= */
const erreur = (message) => { throw new Error(message); };
const texte = (max, { vide = true } = {}) => (v) => {
  if (v !== undefined && v !== null && typeof v !== "string") erreur("Texte attendu.");
  const net = (v || "").replace(/\s+/g, " ").trim();
  if (!net && !vide) erreur("À remplir.");
  return net.length <= max ? net : erreur(`${max} caractères au plus (${net.length} actuellement).`);
};
const oui = (v) => (typeof v === "boolean" ? v : erreur("Choisissez oui ou non."));
const entier = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : erreur(`Un nombre entier de ${min} à ${max}.`));
const parmi = (liste) => (v) => (liste.includes(v) ? v : erreur("Choix inconnu."));
const plusieurs = (permis, message) => (v) => {
  const choix = Array.isArray(v) ? permis.filter((p) => v.includes(p)) : [];
  return choix.length ? choix : erreur(message);
};
const JOURS_DU_MOIS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const jourDeSaison = (v) => {
  if (!v) return null;
  const [, mois, jour] = /^(\d\d)-(\d\d)$/.exec(v) || [];
  return Number(jour) >= 1 && Number(jour) <= (JOURS_DU_MOIS[mois - 1] || 0) ? v : erreur("Ce jour n'existe pas.");
};
/* La règle doit tenir sur une carte 7:12, sans barre de défilement */
const REGLES_MAX = 4, REGLE_MAX = 110;
const regles = (vide) => (v) => {
  if (!Array.isArray(v)) erreur("Règles illisibles.");
  const lignes = v.map((l) => texte(REGLE_MAX)(l)).filter(Boolean);
  if (!vide && !lignes.length) erreur("Écrivez au moins une règle.");
  return lignes.length <= REGLES_MAX ? lignes : erreur(`${REGLES_MAX} règles au plus, pour tenir sur la carte.`);
};
const sansPoppers = (champ) => (v) => (/poppers/i.test(v) ? erreur("Les poppers ont une contre-indication médicale : ils ne sont jamais proposés sous forme de jeu.") : champ(v));
const prixSaisi = (v) => (typeof v === "number" && v > 0 && v <= 100 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6 ? Math.round(v * 100) / 100 : erreur("De 1 à 100 €, avec deux décimales au plus."));

/* « catalogue » : pour vérifier qu'un jeu ou un taux cité existe. « apres » : règles qui croisent plusieurs champs. */
const TABLES = {
  jeux: {
    champs: {
      titre: texte(40, { vide: false }), titre_en: texte(40), titre_es: texte(40),
      accroche: texte(90), accroche_en: texte(90), accroche_es: texte(90),
      regles: regles(false), regles_en: regles(true), regles_es: regles(true),
      mecanique: parmi(Object.keys(MECANIQUES)), icone: parmi(ICONES), joueurs_min: entier(2, 8), joueurs_max: entier(2, 8),
      paquet: texte(40, { vide: false }), niveaux: plusieurs(NIVEAUX, "Cochez au moins un niveau."), gratuit: oui, actif: oui, reglages: (v) => Object(v),
      coffret_id: (v, { medias }) => (v === undefined || v === null ? null : medias.some((m) => m.id === v && m.usage === "coffret") ? v : erreur("Ce coffret n'existe plus."))
    },
    apres(v, erreurs) {
      if (v.joueurs_max < v.joueurs_min) erreurs.joueurs_max = "Le maximum est plus petit que le minimum.";
      if (!MECANIQUES[v.mecanique]) return;
      if (v.mecanique === "soiree" && v.joueurs_min < 3) erreurs.joueurs_min = "Une soirée se joue à 3 au moins.";
      if (v.mecanique === "soiree" && v.gratuit) erreurs.gratuit = "Une soirée distribue des cartes sur les téléphones : elle demande un accès payé.";
      if (v.mecanique === "roue" && SUR_BORNE.some((n) => !v.niveaux?.includes(n))) erreurs.niveaux = "La roue a besoin des cartes Tendres et Complices.";
      if (v.mecanique !== "soiree" && v.niveaux && !SUR_BORNE.some((n) => v.niveaux.includes(n))) erreurs.niveaux = "Sur la borne, il faut au moins les Tendres ou les Complices.";
      const reglages = {};
      for (const [nom, [defaut, min, max]] of Object.entries(MECANIQUES[v.mecanique].options)) {
        try { reglages[nom] = entier(min, max)(v.reglages?.[nom] ?? defaut); } catch (err) { erreurs[nom] = err.message; }
      }
      v.reglages = reglages;
    }
  },
  formules: {
    champs: {
      titre: texte(40, { vide: false }), titre_en: texte(40), titre_es: texte(40), prix_eur: prixSaisi, prix_ttc: oui,
      taux_tva_id: (v, { taux }) => (taux.some((t) => t.id === v) ? v : erreur("Choisissez un taux de TVA.")),
      jeux: (v, { jeux }) => plusieurs(jeux.map((j) => j.id), "Cochez au moins un jeu.")(v), heures: entier(1, 72), actif: oui
    },
    apres(v, erreurs, { taux }) {
      if (erreurs.prix_eur || erreurs.taux_tva_id || erreurs.prix_ttc) return;
      const { ttc } = prix(v, tauxDe(v, taux));
      if (ttc < 100 || ttc > 10_000) erreurs.prix_eur = `Le client paierait ${(ttc / 100).toFixed(2).replace(".", ",")} € TTC : il faut de 1 à 100 €.`;
    }
  },
  taux: {
    champs: {
      libelle: texte(40, { vide: false }),
      taux: (v) => (typeof v === "number" && v >= 0 && v <= 100 && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6 ? Math.round(v * 100) / 100 : erreur("De 0 à 100 %, avec deux décimales au plus.")),
      actif: oui
    },
    apres(v, erreurs, { taux, formules }, id) {
      /* Changer un taux change le prix TTC des formules saisies hors taxes */
      for (const f of erreurs.taux ? [] : formules.filter((x) => x.taux_tva_id === id)) {
        const { ttc } = prix(f, v);
        if (ttc < 100 || ttc > 10_000) erreurs.taux = `La formule « ${f.titre} » sortirait des limites (de 1 à 100 € TTC).`;
      }
      if (taux.some((t) => t.id !== id && t.actif && v.actif && Number(t.taux) === v.taux)) erreurs.taux = "Ce taux existe déjà.";
    }
  },
  cartes: {
    champs: {
      texte: (v) => sansPoppers(texte(LONGUEUR_CARTE, { vide: false }))(v), texte_en: texte(LONGUEUR_CARTE), texte_es: texte(LONGUEUR_CARTE),
      suggestion_boutique: (v) => sansPoppers(texte(80))(v || ""), suggestion_en: texte(80), suggestion_es: texte(80),
      niveau: parmi(NIVEAUX), type: parmi(["Action", "Verite"]), sens_ou_zone: parmi(SENS), duree_sec: entier(0, 300),
      paquet: texte(40, { vide: false }), active: oui, telephone_seul: oui, jouable_groupe: oui, public_cible: parmi(["duo", "groupe"])
    },
    apres(v) {
      if (v.niveau === "Audacieux") v.telephone_seul = true;
      if (v.public_cible === "groupe") v.jouable_groupe = true;
    }
  },
  medias: {
    champs: {
      usage: parmi(USAGES), titre: texte(60, { vide: false }), fichiers: (v) => Object(v), personnage: (v) => v || null,
      debut: jourDeSaison, fin: jourDeSaison, avec_titre: (v) => oui(v ?? false), actif: oui
    },
    apres(v, erreurs, { medias }, id) {
      const ancien = medias.find((m) => m.id === id);
      if (!v.usage) return;
      if (ancien && ancien.usage !== v.usage) erreurs.usage = "Un visuel garde son usage.";
      const costume = v.usage === "costume", attendus = costume ? POSES : ["image"], recus = v.fichiers, nets = {};
      for (const nom of attendus) {
        const cle = recus[nom];
        if (!cle) { if (!costume || POSES_OBLIGATOIRES.includes(nom)) erreurs[`fichier_${nom}`] = "Il manque cette image."; continue; }
        /* Un fichier livré avec la borne ne se choisit pas : il reste seulement sur sa propre ligne */
        if (cleValide(cle, v.usage) || (ancien?.fichiers[nom] === cle && LIVREE.test(cle))) nets[nom] = cle;
        else erreurs[`fichier_${nom}`] = "Image inconnue. Envoyez-la de nouveau.";
      }
      v.fichiers = nets;
      if (!costume) v.personnage = v.debut = v.fin = null;
      else if (!["animateur", "professeur", "voyant"].includes(v.personnage)) erreurs.personnage = "Choisissez un personnage.";
      if (Boolean(v.debut) !== Boolean(v.fin)) erreurs.fin = "Indiquez le début et la fin de la saison.";
      if (v.usage !== "coffret") v.avec_titre = false;
    }
  }
};
export const NOMS_TABLES = { jeux: "jeux", formules: "formules", taux: "taux_tva", cartes: "cartes_jeux", medias: "medias" };

/* { valeurs, erreurs } : tous les champs sont attendus, les inconnus sont ignorés */
export function controlerLigne(table, recus, catalogue, id = null) {
  const valeurs = {}, erreurs = {};
  for (const [champ, controle] of Object.entries(TABLES[table].champs)) {
    try { valeurs[champ] = controle(recus?.[champ], catalogue); } catch (err) { erreurs[champ] = err.message; }
  }
  TABLES[table].apres(valeurs, erreurs, catalogue, id);
  return { valeurs, erreurs };
}
