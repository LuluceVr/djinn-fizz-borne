/* Page mobile : la main secrète d'une Soirée, ou les jeux de la formule réglée. L'adresse porte, après le « # »,
   un jeton signé, puis le prénom et la langue choisie sur la borne. Une fois chargées, les cartes restent sur ce téléphone jusqu'à l'échéance. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const PREFIXE = "djinn_main_";
  const SENS = { Ouie: "Ouïe", Gout: "Goût" };
  const TYPES = { Verite: "Vérité", Action: "Action" };

  const [jeton, prenomBrut = "", langueRecue = ""] = location.hash.slice(1).split("~");
  let prenom = "";
  try { prenom = decodeURIComponent(prenomBrut).slice(0, 20); } catch { /* adresse abîmée : sans prénom */ }

  let jeu = null; /* { sorte, fin, cartes, jeux, jouees: [numéros], distribuees: { jeu: [numéros des cartes de Soirée] },
                      soiree: { jeu, mains, table } : la partie en cours, si ce téléphone a distribué les mains } */
  let paquet = ""; /* plusieurs jeux de cartes dans la formule : celui qui est ouvert */
  let pile = "main";
  let niveau = "Tendre";
  let carte = null;

  /* ================= MÉMOIRE DU TÉLÉPHONE ================= */
  const enregistrer = () => { try { localStorage.setItem(PREFIXE + jeton, JSON.stringify(jeu)); } catch { /* navigation privée : la page suffit */ } };
  function relire() {
    try {
      for (const cle of Object.keys(localStorage).filter((k) => k.startsWith(PREFIXE))) {
        const garde = JSON.parse(localStorage.getItem(cle));
        if (!(garde?.fin > Date.now())) localStorage.removeItem(cle);
        else if (cle === PREFIXE + jeton) jeu = garde;
      }
    } catch { /* stockage bloqué */ }
  }

  function voir(vue) {
    document.querySelectorAll("[data-vue]").forEach((v) => v.classList.toggle("hidden", v.dataset.vue !== vue));
    $("btn-cacher").classList.toggle("hidden", !["main", "soiree"].includes(vue));
  }
  function dire(texte, reessayer = false) {
    ecrire($("message"), texte);
    $("btn-recharger").classList.toggle("hidden", !reessayer);
    voir("message");
  }
  const perime = () => {
    try { localStorage.removeItem(PREFIXE + jeton); } catch { /* stockage bloqué */ }
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    jeu = null;
    dire("Ces cartes ont rejoint la lampe : leur accès est terminé. Le Djinn vous en redonnera en boutique.");
  };

  async function charger() {
    if (!jeton) return dire("Scannez le QR code affiché sur la borne Djinn Fizz pour recevoir vos cartes.");
    relire();
    if (!jeu) {
      dire("Le Djinn prépare vos cartes…");
      try {
        const res = await fetch("/api/main", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jeton }) });
        if (res.status === 403) return perime();
        if (!res.ok) throw new Error(`statut ${res.status}`);
        jeu = { ...await res.json(), jouees: [] };
        enregistrer();
      } catch {
        return dire("La connexion fait défaut. Vos cartes n'ont besoin de réseau qu'une seule fois.", true);
      }
    }
    ecrire($("titre"), prenom ? "La main de {nom}" : jeu.sorte === "duo" ? "Votre jeu complet" : "Votre main secrète", { nom: prenom });
    ecrire($("porte-titre"), prenom ? "{nom}, vos cartes sont prêtes" : "Vos cartes sont prêtes", { nom: prenom });
    ecrire($("duree"), "Jusqu'au {fin}", { fin: () => Langue.moment(jeu.fin) });
    voir("porte");
  }
  $("btn-recharger").addEventListener("click", charger);
  $("btn-majeur").addEventListener("click", () => { voir("main"); peindre(); });
  $("btn-cacher").addEventListener("click", () => voir("porte"));

  /* ================= PILES ================= */
  const NIVEAUX = ["Tendre", "Complice", "Audacieux"];
  /* Cartes reçues avant les formules : les jeux n'y sont pas décrits */
  const SOIREE_ORIGINE = { id: 4, groupe: true, joueurs: [3, 6], reglages: { cartes_par_main: 5 } };
  const titreDe = (j) => (j.textes ? j.textes[Langue.code].titre : tr("Soirée à plusieurs"));
  const soirees = () => (jeu.jeux || [SOIREE_ORIGINE]).filter((j) => j.groupe);
  const paquets = () => [...new Set(jeu.cartes.map((c) => c.paquet || "Classique"))];
  function nomDuPaquet(p) {
    const siens = (jeu.jeux || []).filter((j) => !j.groupe && j.paquet === p);
    return siens.length === 1 ? titreDe(siens[0]) : p;
  }
  const duPaquet = (c) => jeu.sorte !== "duo" || (c.paquet || "Classique") === paquet;
  const enMain = () => jeu.cartes.filter((c) => duPaquet(c) && !jeu.jouees.includes(c.id));
  const duNiveau = () => enMain().filter((c) => c.niveau === niveau);

  function vignette(c, i, jouee) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = jouee ? "jouee" : "dos verso";
    b.style.setProperty("--i", i);
    b.append(
      ecrire(document.createElement("strong"), TYPES[c.type]),
      ecrire(document.createElement("small"), "{texte}", { texte: () => (jouee ? Langue.carte(c).texte : `${tr(c.niveau)} · ${tr(SENS[c.sens] || c.sens)}`) })
    );
    b.addEventListener("click", () => ouvrir(c));
    return b;
  }

  function peindre() {
    const duo = jeu.sorte === "duo", lots = paquets(), vides = !jeu.cartes.length;
    if (!lots.includes(paquet)) paquet = lots[0] || "";
    const presents = NIVEAUX.filter((n) => jeu.cartes.some((c) => duPaquet(c) && c.niveau === n));
    if (!presents.includes(niveau)) niveau = presents[0] || "Tendre";
    const main = pile === "main", restent = enMain(), jouees = jeu.jouees.map((id) => jeu.cartes.find((c) => c.id === id)).filter(Boolean).reverse();
    document.querySelectorAll("[data-pile]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.pile === pile));
      if (b.dataset.pile === "main") ecrire(b, duo ? "Pioche ({n})" : "Ma main ({n})", { n: restent.length });
      else ecrire(b, "Défausse ({n})", { n: jouees.length });
    });
    $("onglets").classList.toggle("hidden", vides);
    $("paquets").classList.toggle("hidden", !duo || !main || lots.length < 2);
    $("paquets").replaceChildren(...(duo ? lots : []).map((p) => {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: nomDuPaquet(p) });
      b.setAttribute("aria-pressed", String(p === paquet));
      b.addEventListener("click", () => { paquet = p; peindre(); });
      return b;
    }));
    $("niveaux").classList.toggle("hidden", !duo || !main || presents.length < 2);
    document.querySelectorAll("#niveaux [data-niveau]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.niveau === niveau));
      b.classList.toggle("hidden", !presents.includes(b.dataset.niveau));
    });

    /* Jeu complet : les cartes se tirent au hasard, elles ne s'étalent pas */
    const visibles = main ? (duo ? [] : restent) : jouees;
    $("pile").replaceChildren(...visibles.map((c, i) => vignette(c, i, !main)));
    $("btn-tirer").classList.toggle("hidden", !(duo && main) || !duNiveau().length);
    const vide = vides ? "Réunissez vos invités : le Djinn distribue à chacun sa main secrète." : !main ? (jouees.length ? "" : "Aucune carte jouée pour l'instant.")
      : duo ? (duNiveau().length ? "{n} cartes vous attendent dans cette pile. Chacune peut être refusée." : "Pile terminée ! Changez d'ambiance, ou reprenez une carte de la défausse.")
        : restent.length ? "" : "Main vide : vous avez tout joué. Bravo !";
    ecrire($("vide"), vide, { n: duNiveau().length });
    $("vide").classList.toggle("hidden", !vide);
    $("prolonger").classList.add("hidden");
    $("btn-rejouer").classList.toggle("hidden", !jeu.jouees.length);
    ecrire($("btn-rejouer"), duo ? "Nouvelle partie" : "Reprendre toutes mes cartes");
    const reprise = jeu.soiree && ecrire(Object.assign(document.createElement("button"), { type: "button", className: "btn" }), "Reprendre la soirée");
    reprise?.addEventListener("click", ouvrirTablee);
    $("soirees").replaceChildren(...reprise ? [reprise] : [], ...(duo ? soirees() : []).map((j) => {
      const b = Object.assign(document.createElement("button"), { type: "button", className: vides ? "btn" : "discret" });
      ecrire(b, "{titre} : distribuer, de {min} à {max}", { titre: () => titreDe(j), min: j.joueurs[0], max: j.joueurs[1] });
      b.addEventListener("click", () => ouvrirSoiree(j));
      return b;
    }));
  }
  document.querySelectorAll("[data-pile]").forEach((b) => b.addEventListener("click", () => { pile = b.dataset.pile; peindre(); }));
  document.querySelectorAll("#niveaux [data-niveau]").forEach((b) => b.addEventListener("click", () => { niveau = b.dataset.niveau; peindre(); }));
  $("btn-tirer").addEventListener("click", () => {
    const pioche = duNiveau();
    ouvrir(pioche[Math.floor(Math.random() * pioche.length)]);
  });

  /* ================= CARTE OUVERTE ================= */
  function ouvrir(c) {
    if (jeu.fin <= Date.now()) return perime();
    carte = c;
    const jouee = jeu.jouees.includes(c.id);
    Grimoire.recto($("g-recto"), c);
    sablier.preparer(jouee ? 0 : c.duree);
    $("g-recto").toggleAttribute("data-pied", !jouee && c.duree > 0);
    ecrire($("g-boutique"), "En boutique : {article}", { article: () => Langue.carte(c).boutique });
    $("g-boutique").classList.toggle("hidden", !(jouee && c.boutique));
    ecrire($("g-jouer"), jouee ? "Reprendre" : "Jouer, défausser");
    ecrire($("g-fermer"), jouee ? "Fermer" : "Plus tard");
    $("grande").showModal();
    Grimoire.ajuster($("g-recto"));
  }
  const sablier = Grimoire.sablier($("g-sablier"), { gong: () => navigator.vibrate?.([120, 60, 220]) });
  $("g-jouer").addEventListener("click", () => {
    const reprise = jeu.jouees.includes(carte.id);
    jeu.jouees = reprise ? jeu.jouees.filter((id) => id !== carte.id) : [...jeu.jouees, carte.id];
    enregistrer();
    $("grande").close();
    peindre();
    if (reprise || !carte.boutique) return;
    const jouee = carte;
    ecrire($("prolonger"), "Pour prolonger, en boutique : {article}", { article: () => Langue.carte(jouee).boutique });
    $("prolonger").classList.remove("hidden");
  });
  $("g-fermer").addEventListener("click", () => $("grande").close());
  $("grande").addEventListener("close", () => sablier.arreter());

  /* ================= NOUVELLE PARTIE ================= */
  /* Les cartes reviennent dans la pioche ; l'échéance (jeu.fin) ne bouge pas. Aucun réseau nécessaire. */
  $("btn-rejouer").addEventListener("click", () => {
    const duo = jeu.sorte === "duo";
    ecrire($("rejouer-titre"), duo ? "Remélanger toutes les cartes ?" : "Reprendre toutes vos cartes ?");
    ecrire($("rejouer-texte"), duo ? "Votre défausse retourne dans la pioche. Votre accès reste ouvert jusqu'au {fin}." : "Votre défausse revient dans votre main. Votre accès reste ouvert jusqu'au {fin}.", { fin: Langue.moment(jeu.fin) });
    ecrire($("rejouer-oui"), duo ? "Nouvelle partie" : "Reprendre");
    $("rejouer-dialog").showModal();
  });
  $("rejouer-non").addEventListener("click", () => $("rejouer-dialog").close());
  $("rejouer-oui").addEventListener("click", () => {
    $("rejouer-dialog").close();
    if (jeu.fin <= Date.now()) return perime();
    jeu.jouees = [];
    jeu.distribuees = {};
    pile = "main";
    enregistrer();
    peindre();
  });

  /* ================= SOIRÉE DISTRIBUÉE PAR CE TÉLÉPHONE ================= */
  /* Ce téléphone devient l'écran maître : il affiche les QR codes, puis les tours, les votes et les scores (soiree.js). Seule la
     distribution demande le réseau. La partie est gardée ici : la page fermée ou rechargée, elle se reprend. */
  const LONGUEUR = 12;
  let rang = -1, joueurs = 4, enCours = false, seul = false, soiree = SOIREE_ORIGINE; /* rang -1 : prénoms ; seul : un seul QR code à remontrer */
  const noms = [];
  const sDialogue = $("soiree-dialog");

  function peindreSoiree(texte = "") {
    const choix = rang < 0, mains = jeu.soiree?.mains || [], joueur = !choix && jeu.soiree.table.joueurs[rang];
    if (choix) ecrire($("soiree-titre"), "Qui joue ce soir ?");
    else ecrire($("soiree-titre"), "{nom}, à vous !", { nom: () => joueur.nom || tr("N° {n}", { n: rang + 1 }) });
    $("soiree-joueurs").classList.toggle("hidden", !choix);
    $("soiree-joueurs").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.textContent) === joueurs)));
    $("soiree-noms").classList.toggle("hidden", !choix);
    $("soiree-noms").querySelectorAll("input").forEach((champ, i) => champ.classList.toggle("hidden", i >= joueurs));
    $("soiree-qr").classList.toggle("hidden", choix);
    $("soiree-ici").classList.toggle("hidden", choix);
    if (texte || choix) ecrire($("soiree-texte"), texte || "Prénoms facultatifs. Chacun recevra {n} cartes secrètes sur son téléphone, jusqu'à la fin de votre accès.", { n: soiree.reglages.cartes_par_main });
    else ecrire($("soiree-texte"), "Main {i} sur {n}. Un seul joueur scanne ce QR code.", { i: rang + 1, n: mains.length });
    ecrire($("soiree-fermer"), choix ? "Fermer" : "Passer ce joueur");
    ecrire($("soiree-suite"), choix ? "Distribuer" : "C'est scanné");
    $("soiree-suite").disabled = enCours;
    if (choix) return QR.effacer($("soiree-qr"));
    const adresse = `${location.origin}/main.html#${[mains[rang], encodeURIComponent(joueur.nom), Langue.code === "fr" ? "" : Langue.code].join("~").replace(/~+$/, "")}`;
    QR.dessiner($("soiree-qr"), adresse, { niveau: "Q" });
    $("soiree-ici").href = adresse;
  }
  function ouvrirSoiree(choisie) {
    if (jeu.fin <= Date.now()) return perime();
    soiree = choisie;
    const [min, max] = soiree.joueurs;
    joueurs = Math.min(max, Math.max(min, joueurs));
    $("soiree-joueurs").replaceChildren(...Array.from({ length: max - min + 1 }, (_, i) => {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: min + i });
      b.addEventListener("click", () => { joueurs = min + i; peindreSoiree(); });
      return b;
    }));
    $("soiree-noms").replaceChildren(...Array.from({ length: max }, (_, i) => {
      const champ = Object.assign(document.createElement("input"), { type: "text", maxLength: LONGUEUR, value: noms[i] || "", autocomplete: "off", placeholder: tr("Joueur {n}", { n: i + 1 }) });
      champ.setAttribute("aria-label", champ.placeholder);
      champ.addEventListener("input", () => { noms[i] = champ.value; });
      return champ;
    }));
    rang = -1;
    peindreSoiree();
    sDialogue.showModal();
  }
  sDialogue.addEventListener("close", () => {
    QR.effacer($("soiree-qr"));
    if (jeu?.soiree && rang >= 0) ouvrirTablee(); /* fermé au milieu de la distribution : les prénoms y redonnent leur QR code */
  });
  const dejaVues = () => (Array.isArray(jeu.distribuees) ? jeu.distribuees : jeu.distribuees?.[soiree.id]) || [];

  async function distribuer() {
    enCours = true;
    peindreSoiree("Le Djinn mélange…");
    let refus = "";
    try {
      const res = await fetch("/api/soiree", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jeton, jeu: soiree.id, joueurs, deja: dejaVues() }) });
      if (res.status === 403) return perime();
      if (!res.ok) throw new Error(`statut ${res.status}`);
      const data = await res.json();
      jeu.distribuees = { ...(Array.isArray(jeu.distribuees) ? {} : jeu.distribuees), [soiree.id]: data.distribuees };
      jeu.soiree = { jeu: soiree.id, mains: data.mains, table: Soiree.nouvelle(Array.from({ length: joueurs }, (_, i) => noms[i] || ""), soiree.reglages.cartes_par_main) };
      enregistrer();
      rang = 0;
      seul = false;
      if (!sDialogue.open) ouvrirTablee();
    } catch (err) {
      console.error("Distribution :", err.message);
      refus = "La distribution demande une connexion. Réessayez dans un instant.";
    } finally {
      enCours = false;
      if (sDialogue.open) peindreSoiree(refus);
    }
  }
  function repondre(present) {
    Soiree.presence(jeu.soiree.table, rang, present);
    enregistrer();
    if (seul || rang === jeu.soiree.mains.length - 1) return sDialogue.close();
    rang++;
    peindreSoiree();
  }
  $("soiree-suite").addEventListener("click", () => { if (rang >= 0) repondre(true); else if (!enCours) distribuer(); });
  $("soiree-fermer").addEventListener("click", () => { if (rang >= 0) repondre(false); else sDialogue.close(); });

  function ouvrirTablee() {
    if (jeu.fin <= Date.now()) return perime();
    Soiree.peindre($("tablee"), jeu.soiree.table, {
      classes: ["btn", "discret"],
      montrerQr(i) { rang = i; seul = true; peindreSoiree(); sDialogue.showModal(); },
      changer() {
        const { joueurs: gardes } = jeu.soiree.table;
        noms.splice(0, noms.length, ...gardes.map((j) => j.nom));
        joueurs = gardes.length;
        ouvrirSoiree(soirees().find((j) => j.id === jeu.soiree.jeu) || soirees()[0]);
      },
      apres(evenement) {
        if (["reussi", "coeur", "podium"].includes(evenement)) navigator.vibrate?.(evenement === "podium" ? [120, 60, 220] : 40);
        enregistrer();
        ouvrirTablee();
      }
    });
    voir("soiree");
    scrollTo(0, 0);
  }
  $("btn-quitter-soiree").addEventListener("click", () => { voir("main"); peindre(); });

  /* Un autre QR code scanné dans le même onglet ne change que la fin de l'adresse */
  addEventListener("hashchange", () => location.reload());
  navigator.serviceWorker?.register("/main-hors-ligne.js", { scope: "/main" }).catch(() => { /* la page ouverte fonctionne sans */ });
  /* La langue reste dans l'adresse : la page rouverte sans réseau, ou le lien partagé, la retrouve */
  Langue.surChangement(() => {
    if (jeu && !document.querySelector('[data-vue="main"]').classList.contains("hidden")) peindre();
    if (jeu?.soiree && !document.querySelector('[data-vue="soiree"]').classList.contains("hidden")) ouvrirTablee();
    if (jeton) history.replaceState(null, "", `#${[jeton, prenomBrut, Langue.code].join("~")}`);
  });
  if (langueRecue) Langue.choisir(langueRecue);
  charger();
})();
