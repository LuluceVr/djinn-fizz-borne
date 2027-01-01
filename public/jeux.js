/* Jeux Coquins : Roue des Désirs, Action ou Vérité, 5 Sens et Soirée. Se charge après borne.js, dont il utilise
   la bulle et les expressions du Djinn. Aucun appel à l'IA. Sans jeton signé par le serveur, seules les cartes
   d'essai sont présentes dans la page : modifier une variable ici ne débloque rien. */
const Jeux = (() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const COPIE = "djinn_fizz_essai_v1"; /* cartes d'essai gardées pour les coupures de réseau */
  const NIVEAUX = { Tendre: "niveau-tendre", Complice: "niveau-complice", Audacieux: "niveau-audacieux" };
  const { icone } = Grimoire;

  /* Coffret et mode d'emploi de chaque jeu */
  const JEUX = {
    roue: {
      nom: "La Roue des Désirs", joueurs: "À deux", icone: "ico-roue", accroche: "Laissez l'astrolabe choisir, du tendre au complice.",
      regles: ["Tournez la roue : elle choisit l'intensité de la carte.", "Défi relevé : une étoile. Trois étoiles ouvrent le palier suivant.", "Une carte ne vous tente pas ? Passez, sans rien perdre."]
    },
    duel: {
      nom: "Action ou Vérité", joueurs: "À deux", icone: "ico-duel", accroche: "Lune contre Soleil : qui osera le plus ?",
      regles: ["Chacun son tour, choisissez Action ou Vérité.", "Chaque carte jouée rapporte un point. Esquiver une Vérité impose une Action.", "Un joker chacun permet de passer son tour. Une Action peut toujours être refusée."]
    },
    sens: {
      nom: "Le Défi des 5 Sens", joueurs: "À deux", icone: "ico-toucher", accroche: "Toucher, ouïe, vue, odorat, goût : lequel réveiller d'abord ?",
      regles: ["Choisissez le sens à éveiller.", "Actions et Vérités alternent pour chaque sens.", "Une carte ne vous tente pas ? Passez et changez de sens."]
    },
    soiree: {
      nom: "Soirée à plusieurs", joueurs: "De 3 à 6 personnes", icone: "ico-soiree", accroche: "Des cartes secrètes sur le téléphone de chacun.",
      regles: ["Entrez les prénoms, puis chacun scanne son QR code.", "Chacun reçoit 5 cartes secrètes sur son téléphone.", "À tour de rôle, jouez une carte puis défaussez-la. Toute carte peut être refusée."]
    }
  };

  /* ================= RÉACTIONS DU DJINN ================= */
  const REACTIONS = {
    distribue: ["reflexion", ["Voyons ce que la lampe vous réserve…", "Mes cartes frémissent. Les vôtres aussi ?", "Celle-ci, je l'ai mélangée avec amour."]],
    chrono: ["clindoeil", ["C'est parti ! Je regarde ailleurs. Enfin, presque.", "Le temps file, savourez-le.", "Top ! Prenez tout votre temps… mais pas plus."]],
    gong: ["emerveille", ["Gong ! Il fait plus chaud dans ma lampe, non ?", "Fini ! Déjà ? Je n'avais pas cligné des yeux.", "Et voilà ! J'en ai des étincelles au turban."]],
    reussi: ["emerveille", ["Bravo ! Même moi, j'en rougis.", "Magnifique. Je n'aurais pas fait mieux en mille ans.", "Quelle audace ! Ma lampe en tremble."]],
    refus: ["clindoeil", ["On passe, et c'est très bien ainsi.", "Sage décision. Une autre carte vous attend.", "Un non se savoure aussi. Au suivant !"]],
    joker: ["clindoeil", ["Joker ! Je n'ai rien vu, rien entendu.", "Pirouette élégante. Mais c'était la seule !"]],
    esquive: ["reflexion", ["On se dérobe ? Alors ce sera une Action !", "Pas de réponse, pas de repos : au travail !"]],
    palier: ["emerveille", ["Trois étoiles ! La roue s'échauffe d'un cran.", "Vous voilà complices. Je monte la température."]],
    voile: ["clindoeil", ["Oh non, juste au moment où ça devenait croustillant…", "Je parie que vous n'oserez pas voir la carte suivante !", "Mes meilleures cartes rougissent encore dans la lampe.", "C'était l'entrée. Le plat, lui, est brûlant."]],
    debloque: ["emerveille", ["Sésame, ouvre-toi ! Toutes les cartes sont à vous.", "La lampe est grande ouverte. Servez-vous !"]],
    rejouer: ["emerveille", ["Cartes mélangées, compteurs à zéro. On recommence !", "Nouvelle partie ! Je fais comme si je n'avais rien vu."]],
    soiree: ["clindoeil", ["Chacun ses secrets, et que personne ne triche !", "J'adore les groupes : les regards en disent long."]]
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
  let reglages = null; /* prix, essai, nombre de cartes : /api/jeux */
  let cartes = [];
  let jeton = null; /* signé par le serveur après règlement */
  let telephone = null;
  let vues = new Set();
  let tirees = 0;
  let ecran = "menu";
  let jeuEnCours = null;
  let apresPaiement = null;
  let ouverts = new Set(); /* coffrets déjà ouverts par ce client */
  let session = 0; /* change au client suivant : une réponse tardive du serveur est ignorée */
  let roue, duel, sens, soiree;
  let paiement = null; /* en cours, par QR code ou auprès de l'équipe : { suivi, fin, depuis } */

  /* Tirage et scores seulement : ni l'accès payé, ni le nombre de cartes offertes déjà jouées */
  function partieNeuve() {
    vues = new Set();
    roue = { palier: 0, etoiles: 0, angle: roue?.angle || 0, tourne: false };
    duel = { tour: 0, points: [0, 0], jokers: [true, true] };
    sens = {};
  }
  function soireeNeuve(noms = ["", "", ""]) {
    soiree = { noms, actif: 0, mains: [], etats: [], rang: 0, distribuees: [], enCours: false };
  }
  function remettreAZero() {
    renoncer(); /* un QR code oublié ne doit plus encaisser */
    session++;
    jeton = telephone = apresPaiement = jeuEnCours = null;
    ouverts = new Set();
    tirees = 0;
    cartes = reglages?.cartes || [];
    partieNeuve();
    soireeNeuve();
  }
  remettreAZero();

  const illimite = () => jeton !== null;
  const restantes = () => Math.max(0, (reglages?.gratuites ?? 0) - tirees);

  /* ================= CARTES D'ESSAI ET RÉGLAGES ================= */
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
        console.warn("Cartes d'essai : copie de la borne utilisée.", err.message);
        try { reglages ||= JSON.parse(localStorage.getItem(COPIE)); } catch { /* pas de copie */ }
      }
      if (reglages && !illimite()) cartes = reglages.cartes;
      chargement = null;
      rafraichir();
    })());
  }

  const { euros, moment } = Langue;

  function rafraichir() {
    const essai = !illimite() && ["menu", "coffret", "roue", "duel", "sens"].includes(ecran) && !!reglages;
    $("bandeau").classList.toggle("hidden", !essai);
    if (essai) {
      const n = restantes();
      ecrire($("bandeau-texte"), n > 1 ? "{n} cartes offertes pour goûter au jeu" : n === 1 ? "Dernière carte gratuite !" : "Vos cartes offertes sont jouées", { n });
      $("bandeau").classList.toggle("fort", n < 2);
    }
    if (reglages) {
      ecrire($("promesse"), "{borne} cartes ici, les {telephone} sur votre téléphone. Vos réponses ne sont jamais enregistrées.", { borne: reglages.surBorne, telephone: reglages.surTelephone });
      ecrire($("voile-borne"), "Les {n} cartes tendres et complices, ici, sans limite", { n: reglages.surBorne });
      ecrire($("voile-prix"), "{prix}", { prix: () => euros(reglages.prix) });
      ecrire($("voile-reglement"), reglages.sumup && reglages.comptoir ? "Réglez par carte sur votre téléphone ou auprès de l'équipe : la borne s'ouvre aussitôt."
        : reglages.comptoir ? "Réglez par carte auprès de l'équipe : la borne s'ouvre aussitôt."
          : reglages.sumup ? (reglages.codeCaisse ? "Réglez par carte sur votre téléphone, ou à la caisse : la borne s'ouvre aussitôt." : "Réglez par carte sur votre téléphone : la borne s'ouvre aussitôt.")
            : reglages.codeCaisse ? "Réglez à la caisse : l'équipe débloque la borne aussitôt." : "Adressez-vous à l'équipe de la boutique.");
      $("btn-payer").classList.toggle("hidden", !reglages.sumup);
      $("btn-comptoir").classList.toggle("hidden", !reglages.comptoir);
      $("btn-caisse").classList.toggle("hidden", !reglages.codeCaisse);
    }
    $("btn-emporter").classList.toggle("hidden", !telephone);
    $("btn-menu-jeux").classList.toggle("hidden", !majeur || ecran === "menu");
    $("btn-regles").classList.toggle("hidden", !majeur || ["menu", "coffret"].includes(ecran));
    $("btn-rejouer").classList.toggle("hidden", !majeur || !["roue", "duel", "sens", "carte", "qr", "bal"].includes(ecran));
  }

  /* ================= ÉCRANS ================= */
  function montrer(nom) {
    ecran = nom;
    arreterChrono();
    interrompreCoffret();
    $("voile").classList.add("hidden");
    document.querySelectorAll("[data-ecran]").forEach((e) => {
      e.classList.toggle("hidden", e.dataset.ecran !== nom);
      e.inert = false;
    });
    if (nom === "roue") peindreRoue();
    if (nom === "duel") peindreDuel();
    if (nom === "noms") peindreNoms();
    if (nom !== "qr") QR.effacer($("qr-joueur")); /* aucun QR code ne reste derrière un autre écran */
    rafraichir();
  }

  async function lancer(jeu) {
    const s = session;
    if (!reglages) await charger();
    if (s !== session) return;
    if (!reglages) {
      speakText("Mes cartes sont coincées dans la lampe : la connexion fait défaut. Réessayez dans un instant.");
      return;
    }
    jeuEnCours = jeu;
    if (ouverts.has(jeu)) return entrer();
    peindreCoffret();
    montrer("coffret");
  }

  function entrer() {
    if (jeuEnCours === "soiree") {
      if (!illimite()) return tirerLeVoile("soiree");
      ouverts.add("soiree");
      return montrer(soiree.mains.length ? "bal" : "noms");
    }
    ouverts.add(jeuEnCours);
    montrer(jeuEnCours);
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
    const jeu = JEUX[jeuEnCours];
    document.querySelectorAll(".coffret-face").forEach((face) => {
      face.querySelector("use").setAttribute("href", `#${jeu.icone}`);
      ecrire(face.querySelector("strong"), jeu.nom);
    });
    ecrire($("coffret-nom"), jeu.nom);
    ecrire($("coffret-accroche"), jeu.accroche);
    ecrire($("coffret-joueurs"), jeu.joueurs);
    const offertes = restantes();
    ecrire($("coffret-prix"), illimite() ? "Votre accès est ouvert"
      : jeuEnCours === "soiree" || !offertes ? "Les quatre jeux : {prix}"
        : offertes === 1 ? "1 carte offerte, puis les quatre jeux : {prix}" : "{n} cartes offertes, puis les quatre jeux : {prix}",
    { n: offertes, prix: () => euros(reglages.prix) });
    peindreRegles($("coffret-regles"));
  }
  const peindreRegles = (liste) => liste.replaceChildren(...JEUX[jeuEnCours].regles.map((texte) => ecrire(document.createElement("li"), texte)));

  function ouvrirCoffret() {
    /* « coffretAnime: false » dans les réglages coupera l'animation, sans retirer l'écran */
    const anime = reglages.coffretAnime !== false && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (ouverture || !anime || (jeuEnCours === "soiree" && !illimite())) return entrer();
    $("coffret").classList.add("ouvre");
    Sons.jouer("cartes");
    ouverture = setTimeout(entrer, OUVERTURE_MS);
  }
  $("coffret").addEventListener("click", ouvrirCoffret);
  $("btn-ouvrir-coffret").addEventListener("click", ouvrirCoffret);
  $("btn-coffret-retour").addEventListener("click", () => montrer("menu"));
  /* Toucher n'importe où pendant l'ouverture mène aussitôt au jeu */
  document.querySelector('[data-ecran="coffret"]').addEventListener("pointerdown", () => { if (ouverture) entrer(); });

  /* ================= NOUVELLE PARTIE ET RÈGLES ================= */
  const rejouer = $("rejouer-dialog");
  $("btn-rejouer").addEventListener("click", () => {
    ecrire($("rejouer-texte"), jeuEnCours === "soiree"
      ? "Toutes les cartes reviennent dans la pioche et les mains sont à redistribuer. Les prénoms restent."
      : "Toutes les cartes reviennent dans la pioche. Scores, jokers et étoiles repartent à zéro.");
    ecrire($("rejouer-acces"), illimite() ? "Votre accès payé reste ouvert, avec la même échéance." : "Les cartes offertes déjà jouées restent comptées.");
    rejouer.showModal();
  });
  $("rejouer-non").addEventListener("click", () => rejouer.close());
  $("rejouer-oui").addEventListener("click", () => {
    rejouer.close();
    carte = null;
    if (jeuEnCours === "soiree") soireeNeuve(soiree.noms);
    else partieNeuve();
    Sons.jouer("cartes");
    reagir("rejouer");
    montrer(jeuEnCours === "soiree" ? "noms" : jeuEnCours);
  });
  $("btn-regles").addEventListener("click", () => {
    ecrire($("regles-titre"), JEUX[jeuEnCours].nom);
    peindreRegles($("regles-liste"));
    $("regles-dialog").showModal();
  });
  $("regles-fermer").addEventListener("click", () => $("regles-dialog").close());

  /* ================= TIRAGE D'UNE CARTE ================= */
  let carte = null;
  function tirer(filtre, { impose = false } = {}) {
    if (!illimite() && restantes() === 0) {
      tirerLeVoile();
      return false;
    }
    const possibles = cartes.filter(filtre);
    if (!possibles.length) {
      speakText("Cette pile est vide pour l'instant. Tentez autre chose !");
      return false;
    }
    let pioche = possibles.filter((c) => !vues.has(c.id));
    if (!pioche.length) { /* tout a été joué : on remélange cette pile */
      possibles.forEach((c) => vues.delete(c.id));
      pioche = possibles.filter((c) => c !== carte);
      if (!pioche.length) pioche = possibles;
    }
    carte = hasard(pioche);
    vues.add(carte.id);
    tirees++;
    montrer("carte");
    peindreCarte(impose);
    return true;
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
    const scene = document.querySelector(".carte-scene");
    scene.classList.remove("donne");
    void scene.offsetWidth;
    scene.classList.add("donne");
    Sons.jouer("cartes");
    reagir(impose ? "esquive" : "distribue");
    $("carte-actions").replaceChildren(...actions(impose));
  }

  function actions(impose) {
    const fait = carte.type === "Verite" ? "J'ai répondu" : "Défi relevé";
    if (jeuEnCours === "duel") {
      const boutons = [];
      if (carte.type === "Verite") boutons.push(bouton("J'esquive", () => tirer((c) => c.type === "Action", { impose: true })));
      if (duel.jokers[duel.tour]) boutons.push(bouton("Joker", () => finDuel("joker")));
      else if (carte.type === "Action") boutons.push(bouton("Passer", () => finDuel("refus")));
      return [...boutons, bouton(fait, () => finDuel("reussi"), true)];
    }
    if (jeuEnCours === "roue") return [bouton("Passer", () => finRoue(false)), bouton(fait, () => finRoue(true), true)];
    return [bouton("Passer", () => finSens(false)), bouton(fait, () => finSens(true), true)];
  }

  /* ================= SABLIER ================= */
  const sablier = Grimoire.sablier($("btn-sablier"), {
    depart: () => reagir("chrono"),
    tic: () => Sons.jouer("tic"),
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

  function etoileDe() {
    const svg = icone("");
    svg.setAttribute("viewBox", "0 0 48 48");
    svg.firstChild.setAttribute("href", "#ico-etoile");
    return svg;
  }

  function peindreRoue() {
    $("roue").querySelectorAll("g").forEach((g) => g.classList.toggle("ferme", ORDRE.indexOf(g.dataset.niveau) > Math.min(roue.palier, 1)));
    $("paliers").replaceChildren(...ORDRE.map((niveau, i) => {
      const p = document.createElement("div");
      p.className = i < roue.palier ? "gagne" : i === roue.palier ? "actuel" : "";
      p.append(icone(NIVEAUX[niveau]), ecrire(document.createElement("strong"), niveau));
      const detail = document.createElement("small");
      if (i === 2) ecrire(detail, "Sur téléphone");
      else for (let e = 0; e < 3; e++) {
        const etoile = etoileDe();
        etoile.classList.toggle("pleine", i < roue.palier || (i === roue.palier && e < roue.etoiles));
        detail.append(etoile);
      }
      p.append(detail);
      return p;
    }));
  }

  function tourner() {
    if (roue.tourne) return;
    if (!illimite() && restantes() === 0) return tirerLeVoile();
    const niveau = roue.palier === 0 || Math.random() < 1 / 3 ? "Tendre" : "Complice";
    const visee = -ORDRE.indexOf(niveau) * PART + (Math.random() - 0.5) * PART * 0.6;
    const tours = Math.ceil((roue.angle - visee) / 360) + 4;
    roue.angle = visee + tours * 360;
    roue.tourne = true;
    const doux = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duree = doux ? 200 : 2600;
    $("roue").style.transition = `transform ${duree}ms cubic-bezier(0.12, 0.7, 0.18, 1)`;
    $("roue").style.transform = `rotate(${roue.angle}deg)`;
    if (!doux) for (let i = 0; i < 16; i++) setTimeout(() => Sons.jouer("cran"), 2300 * (i / 16) ** 2);
    const s = session, encours = roue;
    setTimeout(() => {
      encours.tourne = false;
      if (s !== session || encours !== roue || ecran !== "roue" || currentPersona !== "jeux") return;
      Sons.jouer("tintement");
      tirer((c) => c.niveau === niveau);
    }, duree + 250);
  }
  $("btn-tourner").addEventListener("click", tourner);
  $("roue-cadre").addEventListener("click", tourner);

  function finRoue(releve) {
    if (releve && roue.palier < 2) roue.etoiles++;
    const monte = roue.etoiles === 3;
    if (monte) {
      roue.palier++;
      roue.etoiles = 0;
      Sons.jouer("tintement");
      eclater();
    }
    reagir(monte ? "palier" : releve ? "reussi" : "refus");
    montrer("roue");
    if (monte && roue.palier === 2) {
      ecrireBulle("Trois étoiles de plus ! Mes cartes **Audacieuses** se jouent loin des regards : emportez-les.");
      ouvrirTelephone();
    }
  }

  /* ================= 2. ACTION OU VÉRITÉ ================= */
  const CAMPS = ["Lune", "Soleil"];
  function peindreDuel() {
    $("duel-scores").replaceChildren(...CAMPS.map((nom, i) => {
      const d = document.createElement("div");
      d.classList.toggle("actuel", i === duel.tour);
      d.append(ecrire(document.createElement("strong"), nom), Object.assign(document.createElement("b"), { textContent: duel.points[i] }),
        ecrire(document.createElement("small"), duel.jokers[i] ? "1 joker" : "Joker joué"));
      return d;
    }));
    const camp = CAMPS[duel.tour];
    ecrire($("duel-tour"), "Côté {camp}, à vous : Action ou Vérité ?", { camp: () => tr(camp) });
  }
  document.querySelectorAll("[data-type]").forEach((b) => b.addEventListener("click", () => tirer((c) => c.type === b.dataset.type)));

  function finDuel(issue) {
    if (issue === "reussi") duel.points[duel.tour]++;
    if (issue === "joker") duel.jokers[duel.tour] = false;
    duel.tour = 1 - duel.tour;
    reagir(issue);
    montrer("duel");
  }

  /* ================= 3. LES 5 SENS ================= */
  /* Action et Vérité alternent dans chaque sens, tant que les deux existent */
  document.querySelectorAll("[data-sens]").forEach((b) => b.addEventListener("click", () => {
    const nom = b.dataset.sens;
    const type = sens[nom] === "Action" ? "Verite" : "Action";
    const neuve = (c) => c.sens === nom && c.type === type && !vues.has(c.id);
    if (tirer(cartes.some(neuve) ? neuve : (c) => c.sens === nom)) sens[nom] = carte.type;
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
    $("carte-actions").replaceChildren(bouton("Choisir un autre sens", () => montrer("sens"), true));
  }

  /* ================= 4. SOIRÉE À PLUSIEURS ================= */
  const LONGUEUR = 12;
  const SURNOMS = ["Velours", "Minuit", "Cannelle", "Comète", "Satin", "Jasmin", "Braise", "Mystère", "Étoile", "Caramel"];
  const nomDe = (i) => soiree.noms[i].trim() || tr("N° {n}", { n: i + 1 });

  function peindreNoms() {
    $("noms").replaceChildren(...soiree.noms.map((nom, i) => {
      const b = bouton("{nom}", () => { soiree.actif = i; peindreNoms(); }, false, { nom: () => nom || tr("N° {n}", { n: i + 1 }) });
      b.className = `nom${i === soiree.actif ? " actuel" : ""}${nom ? "" : " vide"}`;
      return b;
    }));
    if (soiree.noms.length < 6) $("noms").append(bouton("+ Ajouter", () => { soiree.noms.push(""); soiree.actif = soiree.noms.length - 1; peindreNoms(); }));
    if (soiree.noms.length > 3) $("noms").append(bouton("− Retirer", () => { soiree.noms.splice(soiree.actif, 1); soiree.actif = Math.min(soiree.actif, soiree.noms.length - 1); peindreNoms(); }));
    $("surnoms").querySelectorAll("button").forEach((b) => { b.disabled = soiree.noms.includes(tr(b.dataset.tr)); });
    ecrire($("btn-distribuer"), "Distribuer à {n} personnes", { n: soiree.noms.length });
  }
  $("surnoms").append(...SURNOMS.map((s) => {
    const b = bouton(s, () => {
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
        const nom = soiree.noms[soiree.actif];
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
    if (soiree.enCours) return;
    const s = session, partie = soiree;
    partie.enCours = true;
    $("btn-distribuer").disabled = $("btn-redistribuer").disabled = true;
    try {
      const res = await fetch("/api/soiree", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jeton, joueurs: partie.noms.length, deja: partie.distribuees })
      });
      const data = await res.json();
      if (s !== session || partie !== soiree) return; /* « Nouvelle partie » pendant la distribution */
      if (res.status === 403) return expirer();
      if (!res.ok) throw new Error(data.error);
      partie.mains = data.mains;
      partie.distribuees = data.distribuees;
      partie.etats = data.mains.map(() => "");
      partie.rang = 0;
      partie.premier = Math.floor(Math.random() * data.mains.length);
      Sons.jouer("cartes");
      reagir("soiree");
      if (ecran === "noms" || ecran === "bal") montrerMain(0);
    } catch (err) {
      if (s !== session || partie !== soiree) return;
      console.error("Distribution :", err.message);
      speakText("Mes cartes se sont mélangées en route. Réessayez dans un instant.");
    } finally {
      partie.enCours = false;
      $("btn-distribuer").disabled = $("btn-redistribuer").disabled = false;
    }
  }
  $("btn-distribuer").addEventListener("click", distribuer);
  $("btn-redistribuer").addEventListener("click", distribuer);

  /* Le prénom et la langue suivent le « # » : ils vont de la borne au téléphone sans jamais passer par le serveur */
  const adresse = (main, nom = "") => `${location.origin}/main.html#${[main, encodeURIComponent(nom), Langue.code === "fr" ? "" : Langue.code].join("~").replace(/~+$/, "")}`;

  function montrerMain(i) {
    montrer("qr");
    soiree.rang = i;
    ecrire($("qr-rang"), "Main {i} sur {n}", { i: i + 1, n: soiree.mains.length });
    ecrire($("qr-nom"), "{nom}, à vous !", { nom: nomDe(i) });
    $("qr-fin").textContent = moment(Grimoire.echeance(soiree.mains[i]));
    QR.dessiner($("qr-joueur"), adresse(soiree.mains[i], nomDe(i)), { niveau: "Q" });
  }
  function mainSuivante(etat) {
    soiree.etats[soiree.rang] = etat;
    const suivante = soiree.etats.findIndex((e, i) => i > soiree.rang && !e);
    if (suivante >= 0) return montrerMain(suivante);
    peindreBal();
    montrer("bal");
  }
  $("btn-scanne").addEventListener("click", () => mainSuivante("scanne"));
  $("btn-passer-joueur").addEventListener("click", () => mainSuivante("passe"));

  function peindreBal() {
    const presents = soiree.etats.flatMap((e, i) => (e === "scanne" ? [i] : []));
    const premier = presents.includes(soiree.premier) ? soiree.premier : presents[0];
    if (premier === undefined) ecrire($("bal-titre"), "Personne n'a encore sa main");
    else ecrire($("bal-titre"), "{nom} ouvre le bal !", { nom: nomDe(premier) });
    $("bal-noms").replaceChildren(...soiree.noms.map((_, i) => {
      const passe = soiree.etats[i] === "passe";
      const b = bouton(passe ? "{nom} · sans téléphone" : "{nom} · main reçue", () => montrerMain(i), false, { nom: nomDe(i) });
      b.className = `nom${passe ? " vide" : ""}`;
      b.title = tr("Afficher de nouveau son QR code");
      return b;
    }));
  }

  /* ================= VOILE, SUMUP, CODE CAISSE, TÉLÉPHONE ================= */
  function tirerLeVoile(ensuite = null) {
    apresPaiement = ensuite;
    /* Avant l'achat, on annonce la durée vendue, donnée par le serveur ; l'heure de fin s'affiche après le paiement */
    ecrire($("voile-telephone"), "Accès {h} h sur votre téléphone : les {n} cartes, Audacieuses comprises", { h: reglages.heuresAcces ?? 24, n: reglages.surTelephone });
    arreterChrono();
    document.querySelectorAll("[data-ecran]").forEach((e) => { e.inert = true; });
    $("voile").classList.remove("hidden");
    if (ensuite === "soiree") {
      faireTaire();
      ecrireBulle("Une soirée distribue jusqu'à **30 cartes secrètes**. Il me faut ma lampe grande ouverte !");
      showExpression("clindoeil", 2200, true);
    } else reagir("voile");
  }
  $("btn-debloquer").addEventListener("click", () => tirerLeVoile());
  $("btn-voile-retour").addEventListener("click", () => montrer("menu"));

  /* Le client scanne, paie chez SumUp ; la borne demande au serveur où en est le paiement, qui interroge SumUp. */
  const reglement = $("pay-dialog");
  const INTERVALLE_MS = 3000;
  const SANS_REPONSE_MS = 20000;
  let auComptoir = false; /* paiement par l'application SumUp du téléphone de l'équipe */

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
    ({ jeton, telephone, cartes } = data);
    paiement = null;
    if (reglement.open) reglement.close();
    if (caisse.open) caisse.close();
    debloquer();
  }

  /* Retire le QR code et l'annule chez SumUp. Un paiement passé à la dernière seconde ouvre quand même la borne. */
  async function renoncer() {
    const p = paiement, s = session;
    if (!p) return "";
    paiement = null;
    try {
      const data = await demanderEtat(p, true);
      if (data.etat === "paye" && s === session && !illimite()) encaisser(data);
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
        if (s === session && dernier !== "paye" && !paiement && reglement.open) peindrePaiement("Aucun paiement n'a été confirmé.", { attente: auComptoir ? "La demande a expiré." : "Ce QR code a expiré.", nouveau: true });
        return;
      }
      if (auComptoir) {
        peindrePaiement(consigneComptoir(p, data), { attente: p.attente });
        continue;
      }
      if (data.etat === "refuse") peindrePaiement("Le paiement n'est pas passé. Réessayez sur le téléphone, ou demandez un nouveau QR code.", { nouveau: true });
      else peindrePaiement(data.joint ? CONSIGNE : "La connexion ralentit. Si vous avez payé, patientez : la borne continue de vérifier.");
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
  async function payer(comptoir) {
    const s = session, d = ++demandePaiement;
    auComptoir = comptoir;
    ecrire($("pay-titre"), comptoir ? "Payez auprès de l'équipe" : "Payez avec votre téléphone");
    ecrire($("pay-nouveau"), comptoir ? "Renvoyer le montant" : "Nouveau QR code");
    $("pay-prix").textContent = euros(reglages.prix);
    if (!comptoir && reglages.sumup === "apercu") {
      peindrePaiement("Aperçu : aucun paiement n'est possible tant que la clé secrète SumUp n'est pas enregistrée.", { attente: "Exemple : le QR code de paiement SumUp s'affichera ici." });
      if (!reglement.open) reglement.showModal();
      return;
    }
    peindrePaiement("", { attente: "Le Djinn prépare votre paiement…" });
    if (!reglement.open) reglement.showModal();
    if (await renoncer() === "paye" || s !== session || d !== demandePaiement) return;
    try {
      const res = await fetch(comptoir ? "/api/comptoir" : "/api/paiement", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ langue: Langue.code }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `statut ${res.status}`);
      const p = { suivi: data.suivi, fin: Date.now() + data.secondes * 1000, depuis: Date.now(), attente: comptoir ? tr("Demande n° {n}", { n: data.numero }) : "" };
      if (s !== session || d !== demandePaiement || !reglement.open) {
        demanderEtat(p, true).catch(() => { /* il s'éteindra seul */ });
        return;
      }
      paiement = p;
      surveillerInactivite(); /* laisse le temps de sortir sa carte */
      $("pay-prix").textContent = euros(data.prix);
      if (comptoir) peindrePaiement(consigneComptoir(p, { joint: true }), { attente: p.attente });
      else {
        peindrePaiement(CONSIGNE);
        QR.dessiner($("pay-qr"), data.url, { niveau: "Q" });
      }
      surveiller(p);
    } catch (err) {
      if (s !== session || d !== demandePaiement) return;
      console.error("Paiement :", err.message);
      peindrePaiement(reglages.codeCaisse ? "Réessayez dans un instant, ou réglez à la caisse." : "Réessayez dans un instant.", { attente: comptoir ? "Le montant n'a pas pu être envoyé." : "Le paiement par téléphone ne répond pas.", nouveau: true });
    }
  }
  $("btn-payer").addEventListener("click", () => payer(false));
  $("btn-comptoir").addEventListener("click", () => payer(true));
  $("pay-nouveau").addEventListener("click", () => payer(auComptoir));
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
  $("btn-caisse").addEventListener("click", () => {
    code = "";
    ecrire($("caisse-message"), "Réservé à l'équipe de la boutique.");
    peindreCode();
    caisse.showModal();
  });
  $("caisse-fermer").addEventListener("click", () => caisse.close());
  caisse.addEventListener("close", () => { code = ""; peindreCode(); });

  $("caisse-valider").addEventListener("click", async () => {
    const s = session;
    envoi = true;
    peindreCode();
    ecrire($("caisse-message"), "Vérification…");
    try {
      const res = await fetch("/api/deverrouiller", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
      const data = await res.json().catch(() => ({}));
      if (s !== session) return;
      if (res.ok) {
        ({ jeton, telephone, cartes } = data);
        caisse.close();
        debloquer();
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
    if (apresPaiement === "soiree") {
      jeuEnCours = "soiree";
      ouverts.add("soiree");
      montrer("noms");
    } else {
      montrer(["roue", "duel", "sens"].includes(jeuEnCours) ? jeuEnCours : "menu");
      ouvrirTelephone();
    }
    apresPaiement = null;
  }

  /* Le jeton de la borne dure 3 heures : largement assez pour un client, trop peu pour une borne oubliée */
  function expirer() {
    jeton = telephone = null;
    cartes = reglages.cartes;
    speakText("Votre partie est terminée sur la borne. Si vous l'avez emportée, elle continue sur votre téléphone.");
    montrer("menu");
  }

  function dessinerTransfert(toile) {
    if (!telephone) return false;
    QR.dessiner(toile, adresse(telephone), { niveau: "Q" });
    return true;
  }
  function ouvrirTelephone() {
    if (!dessinerTransfert($("tel-qr"))) return;
    ecrire($("tel-texte"), "Scannez : les {n} cartes vous suivent jusqu'au {fin}, Audacieuses comprises.", { n: reglages.surTelephone, fin: moment(Grimoire.echeance(telephone)) });
    $("tel-dialog").showModal();
  }
  $("btn-emporter").addEventListener("click", ouvrirTelephone);
  $("tel-fermer").addEventListener("click", () => $("tel-dialog").close());
  $("tel-dialog").addEventListener("close", () => QR.effacer($("tel-qr")));

  /* ================= COMMANDES COMMUNES ================= */
  document.querySelectorAll("[data-jeu]").forEach((b) => b.addEventListener("click", () => lancer(b.dataset.jeu)));
  $("btn-menu-jeux").addEventListener("click", () => montrer("menu"));
  $("btn-majeur-jeux").addEventListener("click", () => {
    ouvrirPortes(true);
    speakText("À la bonne heure ! Quatre jeux, une seule règle : on peut toujours dire non.");
  });

  /* Les textes posés par « ecrire » se traduisent seuls ; restent les dessins et les listes qui dépendent de la langue */
  Langue.surChangement(() => {
    peindreClavier();
    if (ecran === "noms") peindreNoms();
    if (ecran === "qr") montrerMain(soiree.rang); /* le QR code emporte la langue choisie */
    if (ecran === "bal") peindreBal();
  });

  function ambiance(oui) {
    Sons.activer(oui);
    $("btn-ambiance").setAttribute("aria-checked", String(oui));
    if (oui) Sons.jouer("tintement");
  }
  $("btn-ambiance").addEventListener("click", () => ambiance(!Sons.actif));

  return {
    get deverrouille() { return illimite(); },
    get enReglement() { return paiement !== null; },
    dessinerTransfert,
    actualiser() {
      aJour = false;
      charger();
    },
    ouvrir(ouvert) {
      $("porte-jeux").classList.toggle("hidden", ouvert);
      $("jeux").classList.toggle("hidden", !ouvert);
      rafraichir();
    },
    arriver() {
      charger();
      rafraichir();
    },
    quitter() {
      arreterChrono();
      interrompreCoffret();
      if (ecran === "carte") montrer(jeuEnCours);
    },
    reinitialiser() {
      remettreAZero();
      ambiance(false);
      carte = null;
      $("carte-recto").replaceChildren();
      montrer("menu");
    }
  };
})();
