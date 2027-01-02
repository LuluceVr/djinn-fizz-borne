/* Jeux Coquins. Se charge après borne.js, dont il utilise la bulle et les expressions du Djinn. Les jeux, leurs règles et
   les formules viennent de /admin (/api/jeux) ; chaque mécanique a son écran ici. Hormis les cartes d'essai, aucune carte
   n'est dans la page : le serveur les tire une à une, après avoir vérifié la formule inscrite dans le jeton signé. */
const Jeux = (() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const COPIE = "djinn_fizz_essai_v2"; /* jeux et cartes d'essai gardés pour les coupures de réseau */
  const NIVEAUX = { Tendre: "niveau-tendre", Complice: "niveau-complice", Audacieux: "niveau-audacieux" };
  const PARTIES = ["roue", "duel", "sens", "pioche", "carte", "soiree"]; /* écrans d'une partie commencée */
  const { icone } = Grimoire;
  const { euros, moment } = Langue;

  /* Textes d'un jeu ou d'une formule dans la langue de l'écran ; des fonctions, pour suivre le changement de drapeau */
  const textes = (ligne) => ligne.textes[Langue.code];
  const titre = (ligne) => () => textes(ligne).titre;
  const deGroupe = (j) => j.mecanique === "soiree";
  const ecrireJoueurs = (e, { joueurs: [min, max] }) => ecrire(e, max === 2 ? "À deux" : min === max ? "À {max}" : "De {min} à {max} personnes", { min, max });
  function dessin(nom, viewBox = "0 0 48 48") {
    const svg = icone("");
    svg.setAttribute("viewBox", viewBox);
    svg.firstChild.setAttribute("href", `#${nom}`);
    return svg;
  }

  /* ================= RÉACTIONS DU DJINN ================= */
  const REACTIONS = {
    distribue: ["reflexion", ["Voyons ce que la lampe vous réserve…", "Mes cartes frémissent. Les vôtres aussi ?", "Celle-ci, je l'ai mélangée avec amour."]],
    chrono: ["clindoeil", ["C'est parti ! Je regarde ailleurs. Enfin, presque.", "Le temps file, savourez-le.", "Top ! Prenez tout votre temps… mais pas plus."]],
    gong: ["emerveille", ["Gong ! Il fait plus chaud dans ma lampe, non ?", "Fini ! Déjà ? Je n'avais pas cligné des yeux.", "Et voilà ! J'en ai des étincelles au turban."]],
    reussi: ["emerveille", ["Bravo ! Même moi, j'en rougis.", "Magnifique. Je n'aurais pas fait mieux en mille ans.", "Quelle audace ! Ma lampe en tremble."]],
    refus: ["clindoeil", ["On passe, et c'est très bien ainsi.", "Sage décision. Une autre carte vous attend.", "Un non se savoure aussi. Au suivant !"]],
    joker: ["clindoeil", ["Joker ! Je n'ai rien vu, rien entendu.", "Pirouette élégante. Je ferme les yeux !"]],
    esquive: ["reflexion", ["On se dérobe ? Alors ce sera une Action !", "Pas de réponse, pas de repos : au travail !"]],
    palier: ["emerveille", ["Palier franchi ! La roue s'échauffe d'un cran.", "Vous voilà complices. Je monte la température."]],
    voile: ["clindoeil", ["Oh non, juste au moment où ça devenait croustillant…", "Je parie que vous n'oserez pas voir la carte suivante !", "Mes meilleures cartes rougissent encore dans la lampe.", "C'était l'entrée. Le plat, lui, est brûlant."]],
    debloque: ["emerveille", ["Sésame, ouvre-toi ! Toutes les cartes sont à vous.", "La lampe est grande ouverte. Servez-vous !"]],
    rejouer: ["emerveille", ["Cartes mélangées, compteurs à zéro. On recommence !", "Nouvelle partie ! Je fais comme si je n'avais rien vu."]],
    soiree: ["clindoeil", ["Chacun ses secrets, et que personne ne triche !", "J'adore les groupes : les regards en disent long."]],
    coeur: ["emerveille", ["Coup de cœur du groupe ! Ma lampe applaudit.", "Deux points d'un coup ! Quel panache."]],
    podium: ["emerveille", ["Le verdict est tombé ! Saluez le podium.", "Quelle soirée ! J'en garde des paillettes au turban."]]
  };
  const derniere = {};
  const hasard = (liste) => liste[Math.floor(Math.random() * liste.length)];
  function reagir(evenement) {
    const [expression, bulles] = REACTIONS[evenement];
    const texte = hasard(bulles.filter((b) => b !== derniere[evenement]));
    derniere[evenement] = texte;
    faireTaire();
    ecrireBulle(texte);
    showExpression(expression, 2200, true);
  }

  /* ================= ÉTAT D'UN CLIENT ================= */
  let reglages = null; /* jeux, formules, essai, moyens de paiement : /api/jeux */
  let acces = []; /* formules réglées : { jeton, telephone, formule, jeux }, signées par le serveur */
  let jeu = null; /* celui qui est à l'écran */
  let parties = new Map(); /* une par jeu : passer d'un jeu à l'autre ne perd rien */
  let tirees = 0; /* cartes offertes déjà jouées */
  let ecran = "menu";
  let apresPaiement = null; /* le jeu que le client voulait ouvrir */
  let formule = null; /* choisie derrière le voile */
  let ouverts = new Set(); /* coffrets déjà ouverts par ce client */
  let reglesLues = new Set();
  let session = 0; /* change au client suivant : une réponse tardive du serveur est ignorée */
  let paiement = null; /* en cours, par QR code, auprès de l'équipe ou sur le lecteur : { suivi, fin, depuis } */
  let carte = null;

  const option = (nom) => jeu.reglages[nom];
  const nouveaux = {
    roue: () => ({ palier: 0, etoiles: 0, angle: 0, tourne: false }),
    duel: () => ({ tour: 0, points: [0, 0], jokers: [option("jokers"), option("jokers")] }),
    sens: () => ({}),
    pioche: () => ({ niveau: "" }),
    soiree: (avant) => ({ noms: avant?.noms || Array(jeu.joueurs[0]).fill(""), actif: 0, mains: [], etats: [], rang: 0, distribuees: [], table: null, enCours: false })
  };
  /* Tirage et scores seulement : ni l'accès payé, ni le nombre de cartes offertes déjà jouées */
  function partieNeuve() {
    parties.set(jeu.id, { vues: new Set(), ...nouveaux[jeu.mecanique](parties.get(jeu.id)) });
  }
  const partie = () => parties.get(jeu.id);
  function remettreAZero() {
    renoncer(); /* un QR code oublié ne doit plus encaisser */
    session++;
    acces = [];
    jeu = apresPaiement = formule = carte = null;
    parties = new Map();
    ouverts = new Set();
    reglesLues = new Set();
    tirees = 0;
  }
  remettreAZero();

  const accesDe = (j) => acces.findLast((a) => a.jeux.includes(j.id));
  const ouvert = (j) => j.gratuit || Boolean(accesDe(j));
  const restantes = () => Math.max(0, (reglages?.gratuites ?? 0) - tirees);
  const formulesDe = (j) => reglages.formules.filter((f) => !j || f.jeux.includes(j.id));

  /* ================= JEUX ET RÉGLAGES ================= */
  let chargement = null;
  let aJour = false; /* « actualiser », appelé entre deux clients, le remet à faux */
  function charger() {
    if (reglages && aJour) return Promise.resolve();
    return (chargement ||= (async () => {
      try {
        const res = await fetch("/api/jeux");
        if (!res.ok) throw new Error(`statut ${res.status}`);
        reglages = await res.json();
        aJour = true;
        try { localStorage.setItem(COPIE, JSON.stringify(reglages)); } catch { /* stockage bloqué */ }
      } catch (err) {
        console.warn("Jeux : copie de la borne utilisée.", err.message);
        try { reglages ||= JSON.parse(localStorage.getItem(COPIE)); } catch { /* pas de copie */ }
      }
      chargement = null;
      if (!reglages) {
        ecrire($("promesse"), COUPURE);
        setTimeout(charger, 15000);
      }
      peindreMenu();
      rafraichir();
    })());
  }

  function peindreMenu() {
    if (!reglages) return;
    const menu = $("menu-jeux");
    menu.dataset.nombre = reglages.jeux.length > 6 ? "beaucoup" : reglages.jeux.length > 4 ? "six" : "quatre";
    menu.replaceChildren(...reglages.jeux.map((j) => {
      const b = Object.assign(document.createElement("button"), { type: "button", className: "chip-btn" });
      b.append(dessin(j.icone), ecrire(document.createElement("span"), "{titre}", { titre: titre(j) }),
        ecrire(Object.assign(document.createElement("small"), { className: "menu-accroche" }), "{accroche}", { accroche: () => textes(j).accroche }),
        ecrireJoueurs(Object.assign(document.createElement("small"), { className: "menu-joueurs" }), j));
      if (j.gratuit) b.append(ecrire(Object.assign(document.createElement("small"), { className: "offert" }), "Offert"));
      b.addEventListener("click", () => lancer(j));
      return b;
    }));
  }

  function rafraichir() {
    const auMenu = ecran === "menu";
    const essai = Boolean(reglages) && ["menu", "coffret", "roue", "duel", "sens", "pioche"].includes(ecran)
      && (auMenu ? !acces.length && reglages.jeux.some((j) => !j.gratuit) : !ouvert(jeu) && !deGroupe(jeu));
    $("bandeau").classList.toggle("hidden", !essai);
    if (essai) {
      const n = restantes();
      ecrire($("bandeau-texte"), n > 1 ? "{n} cartes offertes pour goûter au jeu" : n === 1 ? "Dernière carte gratuite !" : "Vos cartes offertes sont jouées", { n });
      $("bandeau").classList.toggle("fort", n < 2);
      $("btn-debloquer").classList.toggle("hidden", !formulesDe(auMenu ? null : jeu).length);
    }
    if (reglages) ecrire($("promesse"), "{borne} cartes ici, les {telephone} sur votre téléphone. Vos réponses ne sont jamais enregistrées.", { borne: reglages.surBorne, telephone: reglages.surTelephone });
    $("btn-emporter").classList.toggle("hidden", !acces.length);
    $("btn-menu-jeux").classList.toggle("hidden", !majeur || auMenu);
    $("btn-regles").classList.toggle("hidden", !majeur || ["menu", "coffret"].includes(ecran));
    $("btn-rejouer").classList.toggle("hidden", !majeur || !PARTIES.includes(ecran));
    $("btn-djinn").classList.toggle("hidden", !majeur);
  }

  /* ================= ÉCRANS ================= */
  let demandeTirage = 0; /* une carte demandée au serveur est oubliée si le client change d'écran entre-temps */
  function montrer(nom) {
    ecran = nom;
    demandeTirage++;
    arreterChrono();
    interrompreCoffret();
    $("voile").classList.add("hidden");
    document.querySelectorAll("[data-ecran]").forEach((e) => {
      e.classList.toggle("hidden", e.dataset.ecran !== nom);
      e.inert = false;
    });
    if (nom === "roue") peindreRoue();
    if (nom === "duel") peindreDuel();
    if (nom === "pioche") peindrePioche();
    if (nom === "noms") peindreNoms();
    if (nom === "soiree") peindreTablee();
    if (nom !== "qr") QR.effacer($("qr-joueur")); /* aucun QR code ne reste derrière un autre écran */
    rafraichir();
  }

  async function lancer(choisi) {
    jeu = choisi;
    if (!parties.has(jeu.id)) partieNeuve();
    if (ouverts.has(jeu.id)) return entrer();
    peindreCoffret();
    montrer("coffret");
  }

  function entrer() {
    if (deGroupe(jeu) && !ouvert(jeu)) return tirerLeVoile(jeu);
    ouverts.add(jeu.id);
    if (!deGroupe(jeu)) montrer(jeu.mecanique);
    else if (!partie().mains.length) montrer("noms");
    else if (partie().etats.includes("")) montrerMain(partie().etats.indexOf("")); /* distribution interrompue : elle reprend */
    else montrer("soiree");
    if (!reglesLues.has(jeu.id)) montrerRegles();
  }

  /* ================= COFFRET ================= */
  const OUVERTURE_MS = 850; /* même durée que « coffret-… » dans jeux.css */
  let ouverture = null;
  function interrompreCoffret() {
    clearTimeout(ouverture);
    ouverture = null;
    $("coffret").classList.remove("ouvre");
  }

  function peindreCoffret() {
    const { coffret } = jeu; /* visuel sur mesure, ou rien : le dessin d'origine */
    $("coffret").classList.toggle("sur-mesure", Boolean(coffret));
    $("coffret").classList.toggle("avec-titre", Boolean(coffret?.avecTitre));
    $("coffret").style.setProperty("--visuel", coffret ? `url("${coffret.image}")` : "none");
    document.querySelectorAll(".coffret-face").forEach((face) => {
      face.querySelector("use").setAttribute("href", `#${jeu.icone}`);
      ecrire(face.querySelector("strong"), "{titre}", { titre: titre(jeu) });
    });
    const j = jeu, offertes = ouvert(j) || deGroupe(j) ? 0 : restantes(), formules = formulesDe(j);
    const moindre = formules.reduce((a, f) => (a && a.prix <= f.prix ? a : f), null);
    ecrire($("coffret-nom"), "{titre}", { titre: titre(j) });
    ecrire($("coffret-accroche"), "{accroche}", { accroche: () => textes(j).accroche });
    ecrireJoueurs($("coffret-joueurs"), j);
    ecrire($("coffret-offert"), offertes > 1 ? "{n} cartes offertes" : "1 carte offerte", { n: offertes });
    $("coffret-offert").classList.toggle("hidden", !offertes);
    ecrire($("coffret-prix"), j.gratuit ? "Jeu offert" : accesDe(j) ? "Votre accès est ouvert"
      : formules.length > 1 ? "À partir de {prix}" : formules.length ? "{formule} : {prix}" : "Adressez-vous à l'équipe de la boutique.",
    { formule: moindre && titre(moindre), prix: () => euros(moindre.prix) });
  }

  function ouvrirCoffret() {
    /* « Ouverture animée des coffrets », coupée dans /admin : l'écran reste, sans l'animation */
    const anime = reglages.coffretAnime !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (ouverture || !anime || (deGroupe(jeu) && !ouvert(jeu))) return entrer();
    $("coffret").classList.add("ouvre");
    Sons.jouer("cartes");
    ouverture = setTimeout(entrer, OUVERTURE_MS);
  }
  $("coffret").addEventListener("click", ouvrirCoffret);
  $("btn-ouvrir-coffret").addEventListener("click", ouvrirCoffret);
  $("btn-coffret-retour").addEventListener("click", () => montrer("menu"));
  /* Toucher n'importe où pendant l'ouverture mène aussitôt au jeu */
  document.querySelector('[data-ecran="coffret"]').addEventListener("pointerdown", () => { if (ouverture) entrer(); });

  /* ================= RÈGLES ET NOUVELLE PARTIE ================= */
  /* La règle est une carte du coffret, 7:12 : montrée à la première ouverture, puis par le bouton « Règles » */
  function montrerRegles() {
    const j = jeu;
    reglesLues.add(j.id);
    $("regles-dialog").showModal();
    Grimoire.page($("regles-carte"), () => ({
      rang: tr("Règle du jeu"), signe: dessin(j.icone), titre: textes(j).titre, lignes: textes(j).regles,
      pied: ecrireJoueurs(document.createElement("i"), j).textContent
    }));
  }
  $("btn-regles").addEventListener("click", montrerRegles);
  $("regles-fermer").addEventListener("click", () => $("regles-dialog").close());

  const rejouer = $("rejouer-dialog");
  $("btn-rejouer").addEventListener("click", () => {
    ecrire($("rejouer-titre"), deGroupe(jeu) ? "Recommencer la partie ?" : "Remélanger toutes les cartes ?");
    ecrire($("rejouer-texte"), deGroupe(jeu)
      ? "Les tours et les scores repartent à zéro. Chacun garde ses cartes : aucun QR code à scanner de nouveau."
      : "Toutes les cartes reviennent dans la pioche. Scores, jokers et étoiles repartent à zéro.");
    ecrire($("rejouer-acces"), accesDe(jeu) ? "Votre accès payé reste ouvert, avec la même échéance." : jeu.gratuit ? "" : "Les cartes offertes déjà jouées restent comptées.");
    rejouer.showModal();
  });
  $("rejouer-non").addEventListener("click", () => rejouer.close());
  $("rejouer-oui").addEventListener("click", () => {
    rejouer.close();
    carte = null;
    if (deGroupe(jeu)) Soiree.recommencer(partie().table);
    else partieNeuve();
    Sons.jouer("cartes");
    reagir("rejouer");
    montrer(jeu.mecanique); /* « soiree » est aussi le nom de l'écran des tours */
  });

  /* ================= TIRAGE D'UNE CARTE ================= */
  const COUPURE = "Mes cartes sont coincées dans la lampe : la connexion fait défaut. Réessayez dans un instant.";
  const COLONNES = { niveau: "niveau", type: "type", sens: "sens" };
  const convient = (c, criteres) => Object.entries(criteres).every(([nom, v]) => c[COLONNES[nom]] === v);
  /* Cartes d'essai de ce jeu, seules à être dans la page */
  const dEssai = (criteres = {}) => reglages.cartes.filter((c) => c.paquet === jeu.paquet && jeu.niveaux.includes(c.niveau) && convient(c, criteres));

  /* { carte, oubliees } : au serveur si le jeu est ouvert, sinon parmi les cartes d'essai. « carte: null » : pile sans carte. */
  async function demanderCarte(criteres) {
    const { vues } = partie();
    if (ouvert(jeu)) {
      const res = await fetch("/api/tirage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jeton: accesDe(jeu)?.jeton, jeu: jeu.id, criteres, deja: [...vues], derniere: carte?.id })
      });
      if (!res.ok) throw Object.assign(new Error(`statut ${res.status}`), { statut: res.status });
      return res.json();
    }
    const pile = dEssai(criteres), neuves = pile.filter((c) => !vues.has(c.id)), autres = pile.filter((c) => c.id !== carte?.id);
    const pioche = neuves.length ? neuves : autres.length ? autres : pile;
    return { carte: pioche.length ? hasard(pioche) : null, oubliees: neuves.length ? [] : pile.map((c) => c.id) };
  }

  /* « attendue » : demande déjà partie, pendant que la roue tourne. Renvoie la carte montrée, ou rien. */
  async function tirer(criteres, { impose = false, repli = null, attendue = null } = {}) {
    if (!ouvert(jeu) && restantes() === 0) return void tirerLeVoile(jeu);
    const demande = ++demandeTirage, p = partie();
    const scene = document.querySelector(`[data-ecran="${ecran}"]`);
    scene.inert = true; /* un second toucher ne tire pas une seconde carte */
    const lenteur = setTimeout(() => { if (demande === demandeTirage) { ecrireBulle("Voyons ce que la lampe vous réserve…"); showExpression("reflexion", 2200); } }, 500);
    let tirage;
    try {
      tirage = await (attendue || demanderCarte(criteres));
      if (!tirage.carte && repli) tirage = await demanderCarte(repli);
    } catch (err) {
      if (demande !== demandeTirage) return;
      console.warn("Tirage :", err.message);
      if (err.statut === 403) return void expirer();
      speakText(COUPURE);
      return;
    } finally {
      clearTimeout(lenteur);
      if (demande === demandeTirage) scene.inert = false;
    }
    if (demande !== demandeTirage || currentPersona !== "jeux") return;
    if (!tirage.carte) {
      if (!ouvert(jeu)) return void tirerLeVoile(jeu);
      speakText("Cette pile est vide pour l'instant. Tentez autre chose !");
      return;
    }
    tirage.oubliees.forEach((id) => p.vues.delete(id));
    carte = tirage.carte;
    p.vues.add(carte.id);
    if (!ouvert(jeu)) tirees++;
    montrer("carte");
    peindreCarte(impose);
    return carte;
  }

  function bouton(texte, action, principal = false, valeurs) {
    const b = ecrire(Object.assign(document.createElement("button"), { type: "button", className: principal ? "btn btn-primary" : "btn" }), texte, valeurs);
    b.addEventListener("click", action);
    return b;
  }

  function peindreCarte(impose) {
    Grimoire.recto($("carte-recto"), carte, impose ? "Action imposée" : "");
    $("carte-boutique").classList.add("hidden");
    sablier.preparer(carte.duree);

    /* Les cartes s'éventent, puis celle du dessus se retourne */
    const scene = document.querySelector('[data-ecran="carte"] .carte-scene');
    scene.classList.remove("donne");
    void scene.offsetWidth;
    scene.classList.add("donne");
    Sons.jouer("cartes");
    reagir(impose ? "esquive" : "distribue");
    poserActions(...actions(impose));
  }

  /* Sur un petit écran, la carte couvre la barre du bas : le Djinn reste joignable à côté des boutons */
  function poserActions(...boutons) {
    const djinn = Object.assign($("btn-djinn").cloneNode(true), { id: "" });
    djinn.classList.remove("hidden");
    djinn.addEventListener("click", parler);
    $("carte-actions").replaceChildren(djinn, ...boutons);
  }

  function actions(impose) {
    const fait = carte.type === "Verite" ? "J'ai répondu" : "Défi relevé";
    if (jeu.mecanique === "duel") {
      const boutons = [], jokers = partie().jokers[partie().tour];
      if (carte.type === "Verite") boutons.push(bouton("J'esquive", () => tirer({ type: "Action" }, { impose: true })));
      if (jokers) boutons.push(bouton("Joker", () => finDuel("joker")));
      else if (carte.type === "Action" || !option("jokers")) boutons.push(bouton("Passer", () => finDuel("refus")));
      return [...boutons, bouton(fait, () => finDuel("reussi"), true)];
    }
    const fin = { roue: finRoue, sens: finSens, pioche: finPioche }[jeu.mecanique];
    return [bouton("Passer", () => fin(false)), bouton(fait, () => fin(true), true)];
  }

  /* ================= SABLIER ================= */
  const sablier = Grimoire.sablier($("btn-sablier"), {
    depart: () => reagir("chrono"),
    tic: (tension) => Sons.jouer("tic", tension),
    gong() {
      Sons.jouer("gong");
      eclater();
      reagir("gong");
    }
  });
  const arreterChrono = () => sablier.arreter();

  /* Éclair doré : le gong se voit aussi quand le son est coupé */
  function eclater() {
    $("eclat").classList.remove("vif");
    void $("eclat").offsetWidth;
    $("eclat").classList.add("vif");
  }

  /* ================= 1. LA ROUE DES DÉSIRS ================= */
  const ORDRE = ["Tendre", "Complice", "Audacieux"];
  const PART = 360 / ORDRE.length;
  {
    /* Astrolabe de la maquette : trois secteurs, couronne graduée. Le moyeu, lui, ne tourne pas. */
    const point = (r, deg) => `${(r * Math.sin(deg * Math.PI / 180)).toFixed(2)} ${(-r * Math.cos(deg * Math.PI / 180)).toFixed(2)}`;
    const mots = { Tendre: "douceur et étoiles", Complice: "audace et lune", Audacieux: "sur téléphone" };
    $("roue").innerHTML = `<circle class="fond" r="98"/><circle class="pointille" r="93.500"/><path class="grades" d="${Array.from({ length: 72 }, (_, i) => `M${point(90, i * 5)}L${point(i % 6 ? 87 : 84, i * 5)}`).join("")}"/>`
      + ORDRE.map((niveau, i) => `<g data-niveau="${niveau}" transform="rotate(${i * PART})"><path d="M0 0L${point(80, -PART / 2)}A80 80 0 0 1 ${point(80, PART / 2)}Z"/><use href="/images/grimoire.svg#${NIVEAUX[niveau]}" x="-9" y="-75" width="18" height="18"/><text y="-44"></text><text class="mot" y="-35"></text></g>`).join("")
      + `<circle class="trait" r="80"/><circle class="trait fin" r="74"/><circle class="pointille" r="64"/>`;
    $("roue").querySelectorAll("g").forEach((g) => {
      const { niveau } = g.dataset, [titre, mot] = g.querySelectorAll("text");
      ecrire(titre, "{niveau}", { niveau: () => tr(niveau).toUpperCase() });
      ecrire(mot, mots[niveau]);
    });
  }

  const ETOILES_DESSINEES = 5; /* au-delà, un compte : elles ne tiendraient plus sur la ligne */
  const audacieuses = () => jeu.niveaux.includes("Audacieux") && Boolean(accesDe(jeu)); /* elles ne se jouent que sur un téléphone */

  function peindreRoue() {
    const roue = partie(), total = option("etoiles");
    $("roue").style.transition = "none";
    $("roue").style.transform = `rotate(${roue.angle}deg)`;
    $("roue").querySelectorAll("g").forEach((g) => g.classList.toggle("ferme", ORDRE.indexOf(g.dataset.niveau) > Math.min(roue.palier, 1)));
    $("paliers").replaceChildren(...ORDRE.filter((n) => jeu.niveaux.includes(n)).map((niveau, i) => {
      const p = document.createElement("div");
      p.className = i < roue.palier ? "gagne" : i === roue.palier ? "actuel" : "";
      p.append(icone(NIVEAUX[niveau]), ecrire(document.createElement("strong"), niveau));
      const detail = document.createElement("small");
      if (i === 2) ecrire(detail, "Sur téléphone");
      else if (total > ETOILES_DESSINEES) detail.append(dessin("ico-etoile"), `${i < roue.palier ? total : i === roue.palier ? roue.etoiles : 0} / ${total}`);
      else for (let e = 0; e < total; e++) {
        const etoile = dessin("ico-etoile");
        etoile.classList.toggle("pleine", i < roue.palier || (i === roue.palier && e < roue.etoiles));
        detail.append(etoile);
      }
      p.append(detail);
      return p;
    }));
  }

  function tourner() {
    const roue = partie(), choisi = jeu;
    if (roue.tourne) return;
    if (!ouvert(jeu) && restantes() === 0) return tirerLeVoile(jeu);
    const complice = roue.palier > 0 && Math.random() > 1 / 3 && (ouvert(jeu) || dEssai({ niveau: "Complice" }).length);
    const niveau = complice ? "Complice" : "Tendre";
    const visee = -ORDRE.indexOf(niveau) * PART + (Math.random() - 0.5) * PART * 0.6;
    const tours = Math.ceil((roue.angle - visee) / 360) + 4;
    roue.angle = visee + tours * 360;
    roue.tourne = true;
    const attendue = demanderCarte({ niveau }); /* la carte arrive pendant que la roue tourne */
    attendue.catch(() => { /* traité par « tirer » */ });
    const doux = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duree = doux ? 200 : 2600;
    $("roue").style.transition = `transform ${duree}ms cubic-bezier(0.12, 0.7, 0.18, 1)`;
    $("roue").style.transform = `rotate(${roue.angle}deg)`;
    if (!doux) for (let i = 0; i < 16; i++) setTimeout(() => Sons.jouer("cran"), 2300 * (i / 16) ** 2);
    const s = session;
    setTimeout(() => {
      roue.tourne = false;
      if (s !== session || jeu !== choisi || roue !== partie() || ecran !== "roue" || currentPersona !== "jeux") return;
      Sons.jouer("tintement");
      tirer({ niveau }, { attendue });
    }, duree + 250);
  }
  $("btn-tourner").addEventListener("click", tourner);
  $("roue-cadre").addEventListener("click", tourner);

  function finRoue(releve) {
    const roue = partie(), dernier = audacieuses() ? 2 : 1;
    if (releve && roue.palier < 2 && roue.etoiles < option("etoiles")) roue.etoiles++;
    const monte = roue.palier < dernier && roue.etoiles >= option("etoiles");
    if (monte) {
      roue.palier++;
      roue.etoiles = 0;
      Sons.jouer("tintement");
      eclater();
    }
    reagir(monte ? "palier" : releve ? "reussi" : "refus");
    montrer("roue");
    if (monte && roue.palier === 2) {
      ecrireBulle("Dernier palier ! Mes cartes **Audacieuses** se jouent loin des regards : emportez-les.");
      ouvrirTelephone();
    }
  }

  /* ================= 2. ACTION OU VÉRITÉ ================= */
  const CAMPS = ["Lune", "Soleil"];
  function peindreDuel() {
    const duel = partie();
    $("duel-scores").replaceChildren(...CAMPS.map((nom, i) => {
      const d = document.createElement("div");
      d.classList.toggle("actuel", i === duel.tour);
      d.append(ecrire(document.createElement("strong"), nom), Object.assign(document.createElement("b"), { textContent: duel.points[i] }),
        ecrire(document.createElement("small"), !option("jokers") ? "" : duel.jokers[i] > 1 ? "{n} jokers" : duel.jokers[i] ? "1 joker" : "Joker joué", { n: duel.jokers[i] }));
      return d;
    }));
    const camp = CAMPS[duel.tour];
    ecrire($("duel-tour"), "Côté {camp}, à vous : Action ou Vérité ?", { camp: () => tr(camp) });
  }
  document.querySelectorAll("[data-type]").forEach((b) => b.addEventListener("click", () => tirer({ type: b.dataset.type })));

  function finDuel(issue) {
    const duel = partie();
    if (issue === "reussi") duel.points[duel.tour]++;
    if (issue === "joker") duel.jokers[duel.tour]--;
    duel.tour = 1 - duel.tour;
    reagir(issue);
    montrer("duel");
  }

  /* ================= 3. LES 5 SENS ================= */
  /* Action et Vérité alternent dans chaque sens, tant que les deux existent */
  document.querySelectorAll("[data-sens]").forEach((b) => b.addEventListener("click", async () => {
    const sens = b.dataset.sens, p = partie();
    const tiree = await tirer({ sens, type: p[sens] === "Action" ? "Verite" : "Action" }, { repli: { sens } });
    if (tiree) p[sens] = tiree.type;
  }));

  function finSens(releve) {
    arreterChrono();
    reagir(releve ? "reussi" : "refus");
    if (!releve || !carte.boutique) return montrer("sens");
    sablier.preparer(0);
    $("carte-recto").dataset.pied = "";
    const jouee = carte;
    ecrire($("carte-boutique"), "Pour prolonger, en boutique : {article}", { article: () => Langue.carte(jouee).boutique });
    $("carte-boutique").classList.remove("hidden");
    poserActions(bouton("Choisir un autre sens", () => montrer("sens"), true));
    Grimoire.ajuster($("carte-recto"));
  }

  /* ================= 4. PIOCHE LIBRE ================= */
  /* Un seul paquet, tiré à tour de rôle : la mécanique des jeux créés sans règle particulière */
  function peindrePioche() {
    const p = partie(), choix = jeu.niveaux.filter((n) => n !== "Audacieux");
    $("pioche-niveaux").classList.toggle("hidden", choix.length < 2);
    $("pioche-niveaux").replaceChildren(...["", ...choix].map((n) => {
      const b = bouton(n || "Tout mélanger", () => { p.niveau = n; peindrePioche(); });
      if (n) b.prepend(icone(NIVEAUX[n]));
      b.setAttribute("aria-pressed", String(p.niveau === n));
      return b;
    }));
  }
  const piocher = () => tirer(partie().niveau ? { niveau: partie().niveau } : {});
  $("pioche-tas").addEventListener("click", piocher);
  $("btn-piocher").addEventListener("click", piocher);
  function finPioche(releve) {
    reagir(releve ? "reussi" : "refus");
    montrer("pioche");
  }

  /* ================= 5. SOIRÉE À PLUSIEURS ================= */
  const LONGUEUR = 12;
  const SURNOMS = ["Velours", "Minuit", "Cannelle", "Comète", "Satin", "Jasmin", "Braise", "Mystère", "Étoile", "Caramel"];
  const nomDe = (i) => partie().table.joueurs[i].nom || tr("N° {n}", { n: i + 1 });

  function peindreNoms() {
    const soiree = partie(), [min, max] = jeu.joueurs;
    $("noms").replaceChildren(...soiree.noms.map((nom, i) => {
      const b = bouton("{nom}", () => { soiree.actif = i; peindreNoms(); }, false, { nom: () => nom || tr("N° {n}", { n: i + 1 }) });
      b.className = `nom${i === soiree.actif ? " actuel" : ""}${nom ? "" : " vide"}`;
      return b;
    }));
    if (soiree.noms.length < max) $("noms").append(bouton("+ Ajouter", () => { soiree.noms.push(""); soiree.actif = soiree.noms.length - 1; peindreNoms(); }));
    if (soiree.noms.length > min) $("noms").append(bouton("− Retirer", () => { soiree.noms.splice(soiree.actif, 1); soiree.actif = Math.min(soiree.actif, soiree.noms.length - 1); peindreNoms(); }));
    $("surnoms").querySelectorAll("button").forEach((b) => { b.disabled = soiree.noms.includes(tr(b.dataset.tr)); });
    ecrire($("btn-distribuer"), "Distribuer à {n} personnes", { n: soiree.noms.length });
    $("btn-retour-partie").classList.toggle("hidden", !soiree.table);
  }
  $("surnoms").append(...SURNOMS.map((s) => {
    const b = bouton(s, () => {
      const soiree = partie();
      soiree.noms[soiree.actif] = tr(s);
      const libre = soiree.noms.indexOf("");
      if (libre >= 0) soiree.actif = libre;
      peindreNoms();
    });
    b.className = "surnom";
    return b;
  }));
  const CLAVIERS = {
    fr: ["AZERTYUIOP", "QSDFGHJKLM", "WXCVBNÉÈ-⌫"],
    en: ["QWERTYUIOP", "ASDFGHJKL'", "ZXCVBNM-⌫"],
    es: ["QWERTYUIOP", "ASDFGHJKLÑ", "ZXCVBNMÁ-⌫"]
  };
  const peindreClavier = () => $("clavier").replaceChildren(...CLAVIERS[Langue.code].map((rangee) => {
    const ligne = document.createElement("div");
    ligne.append(...[...rangee].map((touche) => {
      const b = bouton(touche, () => {
        const soiree = partie(), nom = soiree.noms[soiree.actif];
        if (touche === "⌫") soiree.noms[soiree.actif] = nom.slice(0, -1);
        else if (nom.length < LONGUEUR) soiree.noms[soiree.actif] = nom + (/[^-]$/.test(nom) ? touche.toLowerCase() : touche);
        peindreNoms();
      });
      b.className = "touche";
      if (touche === "⌫") b.setAttribute("aria-label", tr("Effacer"));
      return b;
    }));
    return ligne;
  }));
  peindreClavier();

  async function distribuer() {
    const s = session, j = jeu, soiree = partie(), noms = [...soiree.noms];
    if (soiree.enCours) return;
    soiree.enCours = true;
    $("btn-distribuer").disabled = true;
    try {
      const res = await fetch("/api/soiree", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jeton: accesDe(j)?.jeton, jeu: j.id, joueurs: noms.length, deja: soiree.distribuees })
      });
      const data = await res.json();
      if (s !== session || jeu !== j || soiree !== partie()) return; /* « Nouvelle partie » pendant la distribution */
      if (res.status === 403) return expirer();
      if (!res.ok) throw new Error(data.error);
      soiree.mains = data.mains;
      soiree.distribuees = data.distribuees;
      soiree.etats = data.mains.map(() => "");
      soiree.rang = 0;
      soiree.table = Soiree.nouvelle(noms, option("cartes_par_main"));
      Sons.jouer("cartes");
      reagir("soiree");
      if (ecran === "noms") montrerMain(0);
    } catch (err) {
      if (s !== session || jeu !== j || soiree !== partie()) return;
      console.error("Distribution :", err.message);
      speakText("Mes cartes se sont mélangées en route. Réessayez dans un instant.");
    } finally {
      soiree.enCours = false;
      $("btn-distribuer").disabled = false;
    }
  }
  $("btn-distribuer").addEventListener("click", distribuer);
  $("btn-retour-partie").addEventListener("click", () => montrer("soiree"));

  /* Le prénom et la langue suivent le « # » : ils vont de la borne au téléphone sans jamais passer par le serveur */
  const adresse = (main, nom = "") => `${location.origin}/main.html#${[main, encodeURIComponent(nom), Langue.code === "fr" ? "" : Langue.code].join("~").replace(/~+$/, "")}`;

  function montrerMain(i) {
    const soiree = partie();
    montrer("qr");
    soiree.rang = i;
    ecrire($("qr-rang"), "Main {i} sur {n}", { i: i + 1, n: soiree.mains.length });
    ecrire($("qr-nom"), "{nom}, à vous !", { nom: nomDe(i) });
    ecrire($("qr-consigne"), "Scannez pour recevoir vos {n} cartes secrètes. Elles restent sur votre téléphone jusqu'au {fin}, même sans réseau.", { n: option("cartes_par_main"), fin: () => moment(Grimoire.echeance(soiree.mains[i])) });
    QR.dessiner($("qr-joueur"), adresse(soiree.mains[i], nomDe(i)), { niveau: "Q" });
  }
  function mainSuivante(etat) {
    const soiree = partie();
    soiree.etats[soiree.rang] = etat;
    Soiree.presence(soiree.table, soiree.rang, etat === "scanne");
    const suivante = soiree.etats.indexOf("");
    if (suivante >= 0) montrerMain(suivante);
    else montrer("soiree");
  }
  $("btn-scanne").addEventListener("click", () => mainSuivante("scanne"));
  $("btn-passer-joueur").addEventListener("click", () => mainSuivante("passe"));

  /* Tours, votes, scores et podium : soiree.js, commun avec le téléphone hôte */
  function peindreTablee() {
    Soiree.peindre($("tablee"), partie().table, {
      classes: ["btn btn-primary", "btn"], montrerQr: montrerMain, changer: () => montrer("noms"),
      apres(evenement) {
        if (evenement === "podium") { Sons.jouer("gong"); eclater(); }
        else if (["reussi", "coeur"].includes(evenement)) Sons.jouer("tintement");
        if (REACTIONS[evenement]) reagir(evenement);
        peindreTablee();
      }
    });
  }

  /* ================= VOILE, SUMUP, CODE CAISSE, TÉLÉPHONE ================= */
  function tirerLeVoile(voulu = null) {
    apresPaiement = voulu;
    const choix = formulesDe(voulu);
    formule = choix.find((f) => f.id === formule?.id) || choix[0] || null;
    peindreVoile(choix);
    arreterChrono();
    document.querySelectorAll("[data-ecran]").forEach((e) => { e.inert = true; });
    $("voile").classList.remove("hidden");
    if (voulu && deGroupe(voulu)) {
      faireTaire();
      ecrireBulle("Une soirée distribue des **cartes secrètes** à chacun. Il me faut ma lampe grande ouverte !");
      showExpression("clindoeil", 2200, true);
    } else reagir("voile");
  }

  /* Avant l'achat, on annonce la durée vendue, donnée par le serveur ; l'heure de fin s'affiche après le paiement */
  function peindreVoile(choix) {
    const f = formule;
    $("formules").classList.toggle("hidden", choix.length < 2);
    $("voile").classList.toggle("nombreux", choix.length > 2);
    $("formules").replaceChildren(...choix.map((une) => {
      const b = bouton("{titre}", () => { formule = une; peindreVoile(choix); }, false, { titre: titre(une) });
      b.append(ecrire(document.createElement("b"), "{prix}", { prix: () => euros(une.prix) }));
      b.setAttribute("aria-pressed", String(une === f));
      return b;
    }));
    const compris = f ? reglages.jeux.filter((j) => f.jeux.includes(j.id)) : [];
    const aDeux = compris.filter((j) => !deGroupe(j)), osees = aDeux.some((j) => j.niveaux.includes("Audacieux"));
    const point = (nom, texte, valeurs) => {
      const li = document.createElement("li"), svg = dessin(nom);
      svg.setAttribute("class", "ico");
      li.append(svg, ecrire(document.createElement("span"), texte, valeurs));
      return li;
    };
    $("voile-liste").replaceChildren(
      ...aDeux.length ? [
        point("ico-jeux", "{jeux} : {n} cartes ici, sans limite", { jeux: () => aDeux.map((j) => textes(j).titre).join(", "), n: f.surBorne }),
        point("ico-mobile", osees ? "Accès {h} h sur votre téléphone : les {n} cartes, Audacieuses comprises" : "Accès {h} h sur votre téléphone : les {n} cartes", { h: f.heures, n: f.surTelephone })
      ] : [],
      ...compris.filter(deGroupe).map((j) => point("ico-soiree", "{titre}, de {min} à {max} personnes, avec des mains secrètes", { titre: titre(j), min: j.joueurs[0], max: j.joueurs[1] })),
      ...compris.length && !aDeux.length ? [point("ico-mobile", "Accès {h} h sur le téléphone de chacun", { h: f.heures })] : []
    );
    const parCarte = Boolean(f) && Boolean(reglages.sumup || reglages.comptoir || reglages.solo);
    $("voile-prix").parentElement.classList.toggle("carte-prete", parCarte);
    ecrire($("voile-prix"), f ? "{prix}" : "", { prix: () => euros(f.prix) });
    ecrire($("voile-reglement"), parCarte ? "Réglez par carte : la borne s'ouvre aussitôt."
      : f && reglages.codeCaisse ? "Réglez à la caisse : l'équipe débloque la borne aussitôt." : "Adressez-vous à l'équipe de la boutique.");
    $("btn-solo").classList.toggle("hidden", !f || !reglages.solo);
    $("btn-payer").classList.toggle("hidden", !f || !reglages.sumup);
    $("btn-comptoir").classList.toggle("hidden", !f || !reglages.comptoir);
    $("btn-caisse").classList.toggle("hidden", !f || !reglages.codeCaisse);
  }
  $("btn-debloquer").addEventListener("click", () => tirerLeVoile(ecran === "menu" ? null : jeu));
  $("btn-voile-retour").addEventListener("click", () => montrer("menu"));

  /* Le client scanne, paie chez SumUp ; la borne demande au serveur où en est le paiement, qui interroge SumUp. */
  const reglement = $("pay-dialog");
  const INTERVALLE_MS = 3000;
  const SANS_REPONSE_MS = 20000;
  /* Trois façons de payer par carte. « qr » : page SumUp sur le téléphone du client ; « comptoir » : application SumUp du
     téléphone de l'équipe ; « solo » : lecteur physique SumUp Solo. */
  const MOYENS = {
    qr: { route: "/api/paiement", titre: "Payez avec votre téléphone", nouveau: "Nouveau QR code", expire: "Ce QR code a expiré.", panne: "Le paiement par téléphone ne répond pas.",
      refus: "Le paiement n'est pas passé. Réessayez sur le téléphone, ou demandez un nouveau QR code." },
    comptoir: { route: "/api/comptoir", titre: "Payez auprès de l'équipe", nouveau: "Renvoyer le montant", expire: "La demande a expiré.", panne: "Le montant n'a pas pu être envoyé." },
    solo: { route: "/api/solo", titre: "Payez sur le lecteur de carte", nouveau: "Renvoyer au lecteur", expire: "La demande a expiré.", panne: "Le lecteur de carte ne répond pas.",
      refus: "Le paiement n'est pas passé. Renvoyez le montant au lecteur, ou changez de carte." }
  };
  const SOLO = { consigne: "Présentez votre carte sur le lecteur SumUp. La borne s'ouvre toute seule après le paiement.", occupe: "Le lecteur sert déjà un autre client. Réessayez dans une minute.", eteint: "Le lecteur est éteint ou hors réseau. Prévenez l'équipe." };
  let moyen = "qr";

  function peindrePaiement(message, { attente = "", nouveau = false } = {}) {
    if ($("pay-message").dataset.tr !== message) ecrire($("pay-message"), message); /* un lecteur d'écran ne le répète pas */
    $("pay-qr").classList.toggle("hidden", Boolean(attente));
    $("pay-attente").classList.toggle("hidden", !attente);
    ecrire($("pay-attente"), attente);
    $("pay-attente").classList.toggle("numero", Boolean(attente) && attente === paiement?.attente);
    if (attente) QR.effacer($("pay-qr"));
    $("pay-nouveau").classList.toggle("hidden", !nouveau);
  }

  async function demanderEtat(p, renonce = false) {
    const res = await fetch("/api/paiement/suivi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ suivi: p.suivi, renonce }),
      keepalive: renonce
    });
    return { ...await res.json(), joint: res.ok || res.status === 403 };
  }

  function encaisser(data) {
    paiement = null;
    recevoirAcces(data);
    if (reglement.open) reglement.close();
    if (caisse.open) caisse.close();
    debloquer();
  }

  const recevoirAcces = ({ jeton, telephone, formule: numero, jeux }) => acces.push({ jeton, telephone, jeux, formule: reglages.formules.find((f) => f.id === numero) || null });

  /* Retire le QR code et l'annule chez SumUp. Un paiement passé à la dernière seconde ouvre quand même la borne. */
  async function renoncer() {
    const p = paiement, s = session;
    if (!p) return "";
    paiement = null;
    try {
      const data = await demanderEtat(p, true);
      if (data.etat === "paye" && s === session) encaisser(data);
      return data.etat;
    } catch (err) {
      console.warn("Annulation du paiement non confirmée :", err.message); /* il s'éteindra seul au bout de 10 minutes */
      return "";
    }
  }

  async function surveiller(p) {
    while (paiement === p) {
      await new Promise((suite) => setTimeout(suite, INTERVALLE_MS));
      if (paiement !== p) return;
      let data;
      try { data = await demanderEtat(p); } catch { data = { etat: "attente", joint: false }; }
      if (paiement !== p) return;
      if (data.etat === "paye") return encaisser(data);
      if (data.etat === "expire" || Date.now() > p.fin) {
        const s = session;
        const dernier = await renoncer();
        if (s === session && dernier !== "paye" && !paiement && reglement.open) peindrePaiement("Aucun paiement n'a été confirmé.", { attente: MOYENS[moyen].expire, nouveau: true });
        return;
      }
      if (moyen === "comptoir") peindrePaiement(consigneComptoir(p, data), { attente: p.attente });
      else if (data.etat === "refuse") peindrePaiement(MOYENS[moyen].refus, { attente: p.attente, nouveau: true });
      else peindrePaiement(data.joint ? p.consigne : "La connexion ralentit. Si vous avez payé, patientez : la borne continue de vérifier.", { attente: p.attente });
    }
  }
  const CONSIGNE = "Scannez, puis réglez par carte sur la page sécurisée SumUp. La borne s'ouvre toute seule après le paiement.";

  function consigneComptoir(p, { etat, vue, joint }) {
    if (!joint) return "La connexion ralentit. Si vous avez payé, patientez : la borne continue de vérifier.";
    if (etat === "refuse") return "Le paiement n'est pas passé. L'équipe peut réessayer sur son téléphone.";
    if (vue) return "Le téléphone de l'équipe a reçu le montant. Présentez votre carte : la borne s'ouvre toute seule après le paiement.";
    return Date.now() - p.depuis > SANS_REPONSE_MS
      ? "Le téléphone de l'équipe ne répond pas encore. Prévenez la boutique, ou annulez pour payer autrement."
      : "Envoi du montant au téléphone de l'équipe…";
  }

  let demandePaiement = 0;
  async function payer(choisi) {
    const s = session, d = ++demandePaiement, f = formule;
    if (!f) return;
    moyen = choisi;
    const { route, titre: intitule, nouveau, panne } = MOYENS[moyen];
    ecrire($("pay-titre"), intitule);
    ecrire($("pay-nouveau"), nouveau);
    $("pay-prix").textContent = euros(f.prix);
    if (moyen === "qr" && reglages.sumup === "apercu") {
      peindrePaiement("Aperçu : aucun paiement n'est possible tant que la clé secrète SumUp n'est pas enregistrée.", { attente: "Exemple : le QR code de paiement SumUp s'affichera ici." });
      if (!reglement.open) reglement.showModal();
      return;
    }
    peindrePaiement("", { attente: "Le Djinn prépare votre paiement…" });
    if (!reglement.open) reglement.showModal();
    if (await renoncer() === "paye" || s !== session || d !== demandePaiement) return;
    try {
      const res = await fetch(route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ langue: Langue.code, formule: f.id }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(data.error || `statut ${res.status}`), { motif: data.motif });
      const attente = { qr: "", comptoir: tr("Demande n° {n}", { n: data.numero }), solo: tr("Le montant est sur le lecteur") }[moyen];
      const p = { suivi: data.suivi, fin: Date.now() + data.secondes * 1000, depuis: Date.now(), attente, consigne: moyen === "solo" ? SOLO.consigne : CONSIGNE };
      if (s !== session || d !== demandePaiement || !reglement.open) {
        demanderEtat(p, true).catch(() => { /* il s'éteindra seul */ });
        return;
      }
      paiement = p;
      surveillerInactivite(); /* laisse le temps de sortir sa carte */
      $("pay-prix").textContent = euros(data.prix);
      peindrePaiement(moyen === "comptoir" ? consigneComptoir(p, { joint: true }) : p.consigne, { attente });
      if (moyen === "qr") QR.dessiner($("pay-qr"), data.url, { niveau: "Q" });
      surveiller(p);
    } catch (err) {
      if (s !== session || d !== demandePaiement) return;
      console.error("Paiement :", err.message);
      peindrePaiement(SOLO[err.motif] || (reglages.codeCaisse ? "Réessayez dans un instant, ou réglez à la caisse." : "Réessayez dans un instant."), { attente: panne, nouveau: true });
    }
  }
  $("btn-payer").addEventListener("click", () => payer("qr"));
  $("btn-comptoir").addEventListener("click", () => payer("comptoir"));
  $("btn-solo").addEventListener("click", () => payer("solo"));
  $("pay-nouveau").addEventListener("click", () => payer(moyen));
  $("pay-fermer").addEventListener("click", () => reglement.close());
  reglement.addEventListener("close", () => {
    demandePaiement++;
    QR.effacer($("pay-qr"));
    renoncer();
  });

  const caisse = $("caisse-dialog");
  const CHIFFRES = 6;
  let code = "";
  let envoi = false;
  function peindreCode() {
    $("caisse-points").textContent = "●".repeat(code.length) + "○".repeat(CHIFFRES - code.length);
    $("caisse-valider").disabled = envoi || code.length !== CHIFFRES;
  }
  $("pave").append(...["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"].map((t) => {
    if (!t) return document.createElement("span");
    const b = bouton(t, () => {
      if (envoi) return;
      code = t === "⌫" ? code.slice(0, -1) : (code + t).slice(0, CHIFFRES);
      peindreCode();
    });
    if (t === "⌫") b.setAttribute("aria-label", "Effacer");
    return b;
  }));
  /* Le même pavé ouvre les réglages de la borne (borne.js). « corps » complète la demande ; « suite » reçoit la réponse. */
  let usageCode = null; /* { route, corps, suite } */
  function demanderCode(route, corps, suite) {
    usageCode = { route, corps, suite };
    code = "";
    ecrire($("caisse-message"), "Réservé à l'équipe de la boutique.");
    peindreCode();
    caisse.showModal();
  }
  $("btn-caisse").addEventListener("click", () => demanderCode("/api/deverrouiller", () => ({ formule: formule?.id }), (data) => {
    recevoirAcces(data);
    debloquer();
  }));
  $("caisse-fermer").addEventListener("click", () => caisse.close());
  caisse.addEventListener("close", () => { code = ""; peindreCode(); });

  $("caisse-valider").addEventListener("click", async () => {
    const s = session, { route, corps, suite } = usageCode;
    envoi = true;
    peindreCode();
    ecrire($("caisse-message"), "Vérification…");
    try {
      const res = await fetch(route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, ...corps() }) });
      const data = await res.json().catch(() => ({}));
      if (s !== session) return;
      if (res.ok) {
        caisse.close();
        suite(data);
        return;
      }
      const reste = data.restants;
      /* réponses destinées à l'équipe : en français */
      delete $("caisse-message").dataset.tr;
      $("caisse-message").textContent = `${data.error || "Trop d'essais. Patientez une minute."}${reste > 0 ? ` Encore ${reste} essai${reste > 1 ? "s" : ""}.` : res.status === 401 ? " C'était le dernier essai avant un quart d'heure." : ""}`;
    } catch {
      if (s === session) ecrire($("caisse-message"), "Connexion impossible. Réessayez.");
    } finally {
      envoi = false;
      code = "";
      peindreCode();
    }
  });

  function debloquer() {
    if (idleDialog.open) idleDialog.close(); /* le paiement arrive sans que personne ne touche l'écran */
    surveillerInactivite();
    Sons.jouer("tintement");
    eclater();
    reagir("debloque");
    const voulu = apresPaiement && ouvert(apresPaiement) ? apresPaiement : null;
    apresPaiement = null;
    if (!voulu) {
      montrer("menu");
      ouvrirTelephone();
    } else {
      jeu = voulu;
      entrer(); /* une règle jamais lue passe avant le QR code : « Continuer sur mon téléphone » reste dans la barre */
      if (!deGroupe(jeu) && !$("regles-dialog").open) ouvrirTelephone();
    }
  }

  /* Le jeton de la borne dure 3 heures : largement assez pour un client, trop peu pour une borne oubliée */
  function expirer() {
    acces = acces.filter((a) => a !== accesDe(jeu));
    speakText("Votre partie est terminée sur la borne. Si vous l'avez emportée, elle continue sur votre téléphone.");
    montrer("menu");
  }

  /* Un QR code par formule réglée : la dernière d'abord, les autres par leur bouton. Renvoie l'accès dessiné. */
  function dessinerTransfert(toile, choix, voulu = acces.at(-1)) {
    choix.classList.toggle("hidden", acces.length < 2);
    if (!voulu) return null;
    QR.dessiner(toile, adresse(voulu.telephone), { niveau: "Q" });
    choix.replaceChildren(...acces.map((a, i) => {
      const b = bouton(a.formule ? "{titre}" : "N° {n}", () => dessinerTransfert(toile, choix, a), false, { titre: a.formule && titre(a.formule), n: i + 1 });
      b.setAttribute("aria-pressed", String(a === voulu));
      return b;
    }));
    ecrire($("tel-texte"), "Scannez : vos cartes vous suivent jusqu'au {fin}.", { fin: () => moment(Grimoire.echeance(voulu.telephone)) });
    return voulu;
  }
  function ouvrirTelephone() {
    if (dessinerTransfert($("tel-qr"), $("tel-choix"))) $("tel-dialog").showModal();
  }
  $("btn-emporter").addEventListener("click", ouvrirTelephone);
  $("tel-fermer").addEventListener("click", () => $("tel-dialog").close());
  $("tel-dialog").addEventListener("close", () => QR.effacer($("tel-qr")));

  /* ================= COMMANDES COMMUNES ================= */
  $("btn-menu-jeux").addEventListener("click", () => montrer("menu"));
  $("btn-majeur-jeux").addEventListener("click", () => {
    ouvrirPortes(true);
    speakText("À la bonne heure ! Une seule règle : on peut toujours dire non.");
  });

  /* Les textes posés par « ecrire » se traduisent seuls ; restent les dessins et les listes qui dépendent de la langue */
  Langue.surChangement(() => {
    peindreClavier();
    if (ecran === "noms") peindreNoms();
    if (ecran === "qr") montrerMain(partie().rang); /* le QR code emporte la langue choisie */
    if (ecran === "soiree") peindreTablee(); /* les bulles d'aide des prénoms */
  });

  /* ================= PARLER AU DJINN EN PLEINE PARTIE ================= */
  /* La barre du tchat reste masquée pendant le jeu. Ce bouton la ramène ; la partie, derrière, ne bouge pas. */
  function parler() {
    if (!majeur) return;
    afficherTchatJeux(true);
    speakText("Je vous écoute : une règle, une hésitation, un conseil ?");
  }
  $("btn-djinn").addEventListener("click", parler);
  $("btn-retour-jeu").addEventListener("click", () => afficherTchatJeux(false));

  function ambiance(oui) {
    Sons.activer(oui);
    $("btn-ambiance").setAttribute("aria-checked", String(oui));
    if (oui) Sons.jouer("tintement");
  }
  $("btn-ambiance").addEventListener("click", () => ambiance(!Sons.actif));

  return {
    get deverrouille() { return acces.length > 0; },
    get enReglement() { return paiement !== null; },
    get numero() { return ecran === "menu" ? null : jeu?.id ?? null; },
    dessinerTransfert,
    demanderCode,
    actualiser() {
      aJour = false;
      charger();
    },
    ouvrir(oui) {
      $("porte-jeux").classList.toggle("hidden", oui);
      $("jeux").classList.toggle("hidden", !oui);
      rafraichir();
    },
    arriver() {
      charger();
      rafraichir();
    },
    quitter() {
      arreterChrono();
      interrompreCoffret();
      demandeTirage++;
      if (ecran === "carte") montrer(jeu.mecanique);
    },
    reinitialiser() {
      remettreAZero();
      ambiance(false);
      ["carte-recto", "regles-carte", "carte-actions", "formules", "tel-choix", "idle-choix"].forEach((id) => $(id).replaceChildren());
      montrer("menu");
    }
  };
})();
