/* Administration : connexion, réglages et personnages avec brouillon, code caisse, lecteur Solo. Les guides et la zone d'essai
   sont dans admin-cerveau.js, les jeux, cartes et formules dans admin-catalogue.js ; les deux se servent de « Administration », rendu en bas. Aucun secret n'est gardé ici, hormis le jeton signé
   de la session, oublié à la fermeture de l'onglet. Le serveur revérifie tout. */
const Administration = (() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const SESSION = "djinn_admin_v1";
  const RANG = { en: 0, es: 1 };
  const PERSONNAGES = {
    animateur: ["L'Animateur", { animateur: "Mot d'accueil, à l'ouverture de la borne", jeux: "Mot d'accueil, dans les Jeux Coquins" }],
    professeur: ["Le Professeur", { professeur: "Mot d'accueil, dans le Conseil Expert" }],
    voyant: ["L'Astrologue", { voyant: "Mot d'accueil, dans l'Horoscope" }]
  };
  const ESPACES = ["animateur", "jeux", "professeur", "voyant"];
  const TRAITS = { personnalite: ["Personnalité", 1000, 5], ton: ["Ton", 300, 2] };
  const COMPOSES = { accueils: "Mots d'accueil", personnalites: "Personnalité et ton des personnages" }; /* un objet par champ, écrits par ce script */
  const NOMS = { ...COMPOSES };
  document.querySelectorAll("#reglages .champ, #reglages .bascule").forEach((c) => { NOMS[c.querySelector("input, select, textarea").id] = c.querySelector("label, b").textContent; });
  const SIMPLES = Object.keys(NOMS).filter((nom) => !COMPOSES[nom]);

  let jeton = null;
  let serveur = null; /* { version, apercu, modifie, publies, brouillon, origine, codeDefini } */
  let accueils = {};
  let langue = "fr";
  let occupe = false;
  let expiration = null;
  try { jeton = sessionStorage.getItem(SESSION); } catch { /* stockage bloqué : la session vaut jusqu'au rechargement */ }

  function montrer(vue) {
    $("vue-connexion").classList.toggle("hidden", vue !== "connexion");
    $("vue-reglages").classList.toggle("hidden", vue !== "reglages");
    if (vue === "connexion") $("mot-de-passe").focus();
  }

  /* ================= SESSION ================= */
  function fermer(message = "") {
    jeton = null;
    clearTimeout(expiration);
    try { sessionStorage.removeItem(SESSION); } catch { /* stockage bloqué */ }
    $("connexion-erreur").textContent = message;
    montrer("connexion");
  }

  /* « corps » : un objet, envoyé en JSON, ou une image, envoyée telle quelle.
     { error, erreurs } en cas de refus, { ferme } si la session est terminée, sinon la réponse */
  async function requete(route, corps, methode = corps ? "PUT" : "GET") {
    let res;
    const image = corps instanceof Blob;
    try {
      res = await fetch(route, { method: methode, headers: { ...corps && { "Content-Type": image ? corps.type : "application/json" }, Authorization: `Bearer ${jeton}` }, body: image ? corps : corps && JSON.stringify(corps) });
    } catch {
      return { error: "Connexion impossible. Vérifiez le réseau, puis réessayez." };
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      fermer(`${data.error}${enCours() ? " Vos modifications non enregistrées restent dans cet onglet." : ""}`);
      return { ferme: true };
    }
    return res.ok ? data : { erreurs: {}, ...data, error: data.error || "Trop de demandes. Patientez une minute." };
  }
  const appeler = (corps) => requete("/api/admin/reglages", corps && { version: serveur.version, ...corps });

  $("connexion").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("btn-connexion").disabled = true;
    $("connexion-erreur").textContent = "";
    try {
      const res = await fetch("/api/admin/connexion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ motDePasse: $("mot-de-passe").value }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Trop d'essais. Patientez une minute.");
      jeton = data.jeton;
      try { sessionStorage.setItem(SESSION, jeton); } catch { /* stockage bloqué */ }
      await entrer();
    } catch (err) {
      $("connexion-erreur").textContent = err instanceof TypeError ? "Connexion impossible. Vérifiez le réseau." : err.message;
    } finally {
      $("mot-de-passe").value = "";
      $("btn-connexion").disabled = false;
    }
  });
  $("btn-quitter").addEventListener("click", async () => {
    if (enCours() && !await confirmer("Quitter sans enregistrer ?", "Quitter", "Les modifications de cette page seront perdues.")) return;
    serveur = null;
    fermer();
  });

  async function entrer() {
    /* Session expirée pendant une saisie : le formulaire est gardé tel quel, avec la version qu'il connaissait */
    if (!serveur || !modifies().length) {
      const data = await appeler();
      if (data.ferme) return;
      if (data.error) return fermer(data.error);
      recevoir(data);
    }
    const fin = parseInt(jeton.split(".")[1], 36) * 1000;
    clearTimeout(expiration);
    expiration = setTimeout(() => fermer("Votre session de 8 heures est terminée. Reconnectez-vous."), fin - Date.now());
    montrer("reglages");
    peindreEtat();
    lireLecteurs();
    suites.forEach((f) => f());
  }

  /* ================= ONGLETS ================= */
  const suites = []; /* à refaire à chaque connexion */
  const apresEnvoi = []; /* après un brouillon ou une publication */
  const gardiens = []; /* vrais si un autre script a une saisie non enregistrée */
  const ONGLETS = ["reglages", "cerveau", "catalogue", "visuels"];
  function ouvrirOnglet(nom) {
    for (const o of ONGLETS) {
      $(`tab-${o}`).setAttribute("aria-selected", String(o === nom));
      $(`onglet-${o}`).classList.toggle("hidden", o !== nom);
    }
    $("pied-reglages").classList.toggle("hidden", nom !== "reglages" && nom !== "cerveau"); /* un seul brouillon pour les deux */
  }
  ONGLETS.forEach((nom) => $(`tab-${nom}`).addEventListener("click", () => ouvrirOnglet(nom)));
  document.querySelectorAll("[data-onglet]").forEach((b) => b.addEventListener("click", () => { ouvrirOnglet(b.dataset.onglet); scrollTo(0, 0); }));
  $("vers-formules").addEventListener("click", () => { ouvrirOnglet("catalogue"); $("cat-formules").scrollIntoView(); });

  /* ================= COÛT DES CRÉDITS IA ================= */
  let couts = {};
  const euros = (n) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: n < 0.1 ? 3 : 2 })} €`;
  function peindreCouts() {
    const delai = $("relecture_s").valueAsNumber;
    $("relecture-effet").textContent = delai === 0 ? "Rien ne part seul : le client touche « Oui, c'est ça » ou « Corriger »."
      : delai > 0 ? `Un compte à rebours de ${delai} seconde${delai > 1 ? "s" : ""}, puis la phrase part. À 0, le client valide lui-même.` : "";
    for (const [nom, { modele, unite, base, volume }] of Object.entries(couts)) {
      const n = $(nom).valueAsNumber || 0;
      const ligne = (texte, prix) => {
        const p = document.createElement("p");
        p.append(`${texte} : `, Object.assign(document.createElement("b"), { textContent: `environ ${euros(prix)}` }));
        return p;
      };
      $(`cout-${nom}`).replaceChildren(
        ligne("100 appels", unite * 100), ligne(volume[0], volume[1]),
        ligne(`Plafond atteint pendant une heure (${n} appels)`, unite * n), ligne(`Plafond du jour (${n * 12} appels)`, unite * n * 12),
        Object.assign(document.createElement("small"), { textContent: `Modèle ${modele}. Calcul pour ${base}.` })
      );
    }
  }

  /* ================= LECTEUR SUMUP SOLO ================= */
  function recevoirLecteurs(data) {
    $("solo-erreur").textContent = data.error || "";
    const { lecteurs = [], choisi = "" } = data;
    $("solo-etat").textContent = data.error ? "" : choisi && lecteurs.some((l) => l.id === choisi) ? "Un lecteur est associé." : "Aucun lecteur choisi : voir « Lecteur Solo », plus bas.";
    if (data.error) return;
    $("solo-choix").replaceChildren(new Option("Aucun lecteur", ""), ...lecteurs.map((l) => new Option(l.nom || l.id, l.id, false, l.id === choisi)));
  }
  const lireLecteurs = async () => { const data = await requete("/api/admin/solo"); if (!data.ferme) recevoirLecteurs(data); };
  async function envoyerLecteur(corps) {
    const avant = serveur.version, data = await requete("/api/admin/solo", corps);
    if (data.ferme) return false;
    recevoirLecteurs(data);
    if (!data.error) suivreVersion(avant, data.version);
    return !data.error;
  }
  $("solo-choix").addEventListener("change", async () => { if (!await envoyerLecteur({ action: "choisir", id: $("solo-choix").value })) lireLecteurs(); });
  $("form-solo").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (await envoyerLecteur({ action: "associer", code: $("solo-code").value })) $("solo-code").value = "";
  });

  /* Le lecteur et le catalogue font avancer le numéro de version : sans ce suivi, « Publier » croirait à un autre appareil */
  function suivreVersion(avant, apres) {
    if (serveur && apres && serveur.version === avant) serveur.version = apres;
  }

  /* ================= FORMULAIRE ================= */
  const noeud = (balise, champs = {}) => Object.assign(document.createElement(balise), champs);
  $("fiches-personnages").append(...Object.entries(PERSONNAGES).map(([nom, [titre, accueilsDe]]) => {
    const fiche = noeud("article", { className: "personnage" }), champs = noeud("div", { className: "personnage-champs" });
    const origine = noeud("button", { type: "button", className: "btn petit", textContent: "Reprendre la personnalité et le ton d'origine" });
    origine.addEventListener("click", () => {
      for (const trait of Object.keys(TRAITS)) $(`${trait}-${nom}`).value = serveur.origine[nom][trait];
      peindreEtat();
    });
    const champ = (id, texte, max, lignes) => {
      const bloc = noeud("div", { className: "champ" }), zone = noeud("textarea", { id, maxLength: max, rows: lignes });
      bloc.append(noeud("label", { htmlFor: id, textContent: texte }), zone);
      return [bloc, zone];
    };
    champs.append(...Object.entries(TRAITS).map(([trait, [texte, max, lignes]]) => champ(`${trait}-${nom}`, texte, max, lignes)[0]), origine,
      ...Object.entries(accueilsDe).map(([espace, texte]) => {
        const [bloc, zone] = champ(`accueil-${espace}`, texte, 220, 2);
        zone.addEventListener("input", () => { (accueils[espace] ||= {})[langue] = zone.value; });
        return bloc;
      }));
    fiche.append(noeud("img", { src: `/images/portrait-${nom}.jpg`, alt: "", width: 64, height: 64 }), noeud("h3", { textContent: titre }), champs);
    return fiche;
  }));

  function peindreAccueils() {
    for (const nom of ESPACES) {
      const champ = $(`accueil-${nom}`), fr = accueils[nom]?.fr?.trim();
      champ.value = accueils[nom]?.[langue] || "";
      champ.lang = langue;
      champ.placeholder = langue === "fr" ? ACCUEILS[nom] : fr ? "Sans traduction, la phrase française s'affiche." : TRADUCTIONS[ACCUEILS[nom]][RANG[langue]];
    }
    document.querySelectorAll("[data-langue]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.langue === langue)));
  }
  document.querySelectorAll("[data-langue]").forEach((b) => b.addEventListener("click", () => { langue = b.dataset.langue; peindreAccueils(); }));

  function remplir(valeurs) {
    for (const nom of SIMPLES) {
      const champ = $(nom);
      if (champ.type === "checkbox") champ.checked = valeurs[nom];
      else champ.value = "secondes" in champ.dataset ? valeurs[nom] / 60 : valeurs[nom];
    }
    for (const nom of Object.keys(PERSONNAGES)) for (const trait of Object.keys(TRAITS)) $(`${trait}-${nom}`).value = valeurs.personnalites?.[nom]?.[trait] || serveur.origine[nom][trait];
    accueils = structuredClone(valeurs.accueils || {});
    peindreAccueils();
  }

  function lire() {
    const valeurs = {};
    for (const nom of SIMPLES) {
      const champ = $(nom);
      if (champ.type === "checkbox") valeurs[nom] = champ.checked;
      else if (champ.type !== "number") valeurs[nom] = champ.value.trim();
      else valeurs[nom] = "secondes" in champ.dataset ? Math.round(champ.valueAsNumber * 60) : champ.valueAsNumber; /* vide : refusé par le serveur */
    }
    valeurs.accueils = {};
    for (const nom of ESPACES) for (const l of ["fr", "en", "es"]) {
      const phrase = (accueils[nom]?.[l] || "").replace(/\s+/g, " ").trim();
      if (phrase) (valeurs.accueils[nom] ||= {})[l] = phrase;
    }
    /* Vide, ou laissé tel quel : le texte d'origine */
    valeurs.personnalites = {};
    for (const nom of Object.keys(PERSONNAGES)) for (const trait of Object.keys(TRAITS)) {
      const texte = $(`${trait}-${nom}`).value.trim();
      if (texte && texte !== serveur.origine[nom][trait]) (valeurs.personnalites[nom] ||= {})[trait] = texte;
    }
    return valeurs;
  }

  const aPlat = (objet) => JSON.stringify(Object.entries(objet || {}).flatMap(([nom, textes]) => Object.entries(textes).map((t) => [nom, ...t].join("|"))).sort());
  const differents = (a, b) => Object.keys(NOMS).filter((nom) => (COMPOSES[nom] ? aPlat(a[nom]) !== aPlat(b[nom]) : !Object.is(a[nom], b[nom])));
  const modifies = () => (serveur ? differents(lire(), serveur.brouillon || serveur.publies) : []);
  const enCours = () => modifies().length > 0 || gardiens.some((f) => f());

  function recevoir(data) {
    serveur = data;
    couts = data.couts || couts;
    remplir(data.brouillon || data.publies);
    $("avis-apercu").classList.toggle("hidden", !data.apercu);
    $("derniere").textContent = `Dernière modification le ${new Date(data.modifie).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}`;
    $("code-etat").textContent = data.codeDefini ? "Un code est enregistré ; il n'est jamais réaffiché." : "Aucun code valable n'est enregistré : le paiement auprès de l'équipe est fermé.";
    signaler({});
    peindreCouts();
  }

  function signaler(erreurs) {
    document.querySelectorAll("#reglages .erreur:not([data-erreur])").forEach((e) => e.remove());
    document.querySelectorAll("#reglages [aria-invalid]").forEach((e) => { e.removeAttribute("aria-invalid"); e.removeAttribute("aria-describedby"); });
    for (const nom of Object.keys(COMPOSES)) document.querySelector(`[data-erreur="${nom}"]`).textContent = erreurs[nom] || "";
    for (const [nom, message] of Object.entries(erreurs)) {
      const champ = !COMPOSES[nom] && $(nom);
      if (!champ) continue;
      const p = Object.assign(document.createElement("p"), { className: "erreur", id: `erreur-${nom}`, textContent: message });
      champ.setAttribute("aria-invalid", "true");
      champ.setAttribute("aria-describedby", p.id);
      (champ.closest(".unite") || champ).after(p);
    }
    const [premier] = Object.keys(erreurs);
    if (!premier) return;
    ouvrirOnglet(COMPOSES[premier] ? "cerveau" : "reglages");
    $({ accueils: "accueil-animateur", personnalites: "personnalite-animateur" }[premier] || premier).focus();
  }

  function peindreEtat(message = "") {
    if (!serveur) return;
    const change = modifies().length > 0, enAttente = Boolean(serveur.brouillon);
    $("etat").textContent = message || (change ? "Modifications non enregistrées." : enAttente ? "Brouillon enregistré. La borne ne l'affiche pas encore." : "La borne utilise ces réglages.");
    $("btn-brouillon").disabled = occupe || !change;
    $("btn-publier").disabled = occupe || !(change || enAttente);
    $("btn-abandonner").disabled = occupe;
    $("btn-abandonner").classList.toggle("hidden", !enAttente);
  }
  $("reglages").addEventListener("input", () => { peindreEtat(); peindreCouts(); });
  $("cerveau").addEventListener("input", () => peindreEtat());
  for (const id of ["reglages", "cerveau"]) $(id).addEventListener("submit", (e) => e.preventDefault());
  window.addEventListener("beforeunload", (e) => { if (jeton && enCours()) e.preventDefault(); });

  /* ================= ENREGISTRER ================= */
  function confirmer(titre, action, texte, liste = []) {
    const d = $("confirmation");
    $("confirmation-titre").textContent = titre;
    $("confirmation-oui").textContent = action;
    $("confirmation-texte").textContent = texte;
    $("confirmation-liste").replaceChildren(...liste.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    d.returnValue = "";
    d.showModal();
    return new Promise((suite) => d.addEventListener("close", () => suite(d.returnValue === "oui"), { once: true }));
  }
  $("confirmation-oui").addEventListener("click", () => $("confirmation").close("oui"));
  $("confirmation-non").addEventListener("click", () => $("confirmation").close(""));

  async function envoyer(corps, succes) {
    if (occupe) return null;
    occupe = true;
    peindreEtat("Enregistrement…");
    const data = await appeler(corps);
    occupe = false;
    if (data.ferme) return null;
    if (data.error) {
      signaler(data.erreurs);
      peindreEtat(data.error);
      return null;
    }
    recevoir(data);
    peindreEtat(succes);
    apresEnvoi.forEach((f) => f());
    return data;
  }

  $("btn-brouillon").addEventListener("click", () => envoyer({ action: "brouillon", reglages: lire() },
    serveur.apercu ? "Brouillon enregistré. Ouvrez la borne de cet aperçu pour l'essayer." : "Brouillon enregistré. La borne ne l'affiche pas encore."));
  $("btn-publier").addEventListener("click", async () => {
    const reglages = lire(), liste = differents(reglages, serveur.publies).map((nom) => NOMS[nom]);
    if (!await confirmer("Publier sur la borne ?", "Publier", "La borne reçoit les changements en 30 secondes au plus et les applique entre deux clients.", liste)) return;
    envoyer({ action: "publier", reglages }, "Publié. La borne applique ces réglages entre deux clients.");
  });
  $("btn-abandonner").addEventListener("click", async () => {
    if (await confirmer("Abandonner le brouillon ?", "Abandonner", "Le formulaire reprend les réglages actuels de la borne.")) envoyer({ action: "abandonner" }, "Brouillon abandonné.");
  });

  /* Le code part seul : il agit aussitôt, et ne traîne jamais dans un brouillon */
  $("form-code").addEventListener("submit", async (e) => {
    e.preventDefault();
    const code = $("nouveau-code").value;
    $("code-erreur").textContent = /^[0-9]{6}$/.test(code) ? "" : "Le code compte 6 chiffres.";
    if ($("code-erreur").textContent || occupe) return;
    if (modifies().length) { $("code-erreur").textContent = "Enregistrez ou publiez d'abord vos autres modifications."; return; }
    if (!await confirmer("Changer le code caisse ?", "Changer", "L'ancien code cesse de fonctionner, et chaque téléphone de l'équipe devra se reconnecter.")) return;
    occupe = true;
    const data = await appeler({ action: "code", code });
    occupe = false;
    $("nouveau-code").value = "";
    if (data.ferme) return;
    if (data.error) { $("code-erreur").textContent = data.error; return; }
    recevoir(data);
    peindreEtat("Code caisse changé.");
  });

  /* ================= RUBRIQUE EN COURS ================= */
  const liens = [...document.querySelectorAll("nav a")];
  const vigie = new IntersectionObserver((entrees) => entrees.forEach(({ isIntersecting, target }) => {
    if (isIntersecting) liens.forEach((a) => {
      if (a.hash === `#${target.id}`) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }), { rootMargin: "-10% 0px -75% 0px" });
  document.querySelectorAll(".corps section").forEach((s) => vigie.observe(s));

  if (jeton) queueMicrotask(entrer); /* après les autres scripts */
  else montrer("connexion");
  return { requete, confirmer, suivreVersion, euros, lire, surConnexion: (f) => suites.push(f), surEnvoi: (f) => apresEnvoi.push(f), garder: (f) => gardiens.push(f) };
})();
