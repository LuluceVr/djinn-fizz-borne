/* Page mobile : la main secrète d'une Soirée (5 cartes), ou le jeu complet à deux. L'adresse porte, après le « # »,
   un jeton signé puis le prénom. Une fois chargées, les cartes restent sur ce téléphone jusqu'à l'échéance. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const PREFIXE = "djinn_main_";
  const SENS = { Ouie: "Ouïe", Gout: "Goût" };
  const TYPES = { Verite: "Vérité", Action: "Action" };

  const [jeton, prenomBrut = ""] = location.hash.slice(1).split("~");
  let prenom = "";
  try { prenom = decodeURIComponent(prenomBrut).slice(0, 20); } catch { /* adresse abîmée : sans prénom */ }

  let jeu = null; /* { sorte, fin, cartes, jouees: [numéros], distribuees: [numéros des cartes de Soirée] } */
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
    $("btn-cacher").classList.toggle("hidden", vue !== "main");
  }
  function dire(texte, reessayer = false) {
    $("message").textContent = texte;
    $("btn-recharger").classList.toggle("hidden", !reessayer);
    voir("message");
  }
  const perime = () => {
    try { localStorage.removeItem(PREFIXE + jeton); } catch { /* stockage bloqué */ }
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    jeu = null;
    dire("Ces cartes ont rejoint la lampe : elles vivent 24 heures. Le Djinn vous en redonnera en boutique.");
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
    $("titre").textContent = prenom ? `La main de ${prenom}` : jeu.sorte === "duo" ? "Votre jeu complet" : "Votre main secrète";
    $("porte-titre").textContent = prenom ? `${prenom}, vos cartes sont prêtes` : "Vos cartes sont prêtes";
    $("duree").textContent = `Jusqu'au ${new Date(jeu.fin).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" })}`;
    voir("porte");
  }
  $("btn-recharger").addEventListener("click", charger);
  $("btn-majeur").addEventListener("click", () => { voir("main"); peindre(); });
  $("btn-cacher").addEventListener("click", () => voir("porte"));

  /* ================= PILES ================= */
  const enMain = () => jeu.cartes.filter((c) => !jeu.jouees.includes(c.id));
  const duNiveau = () => enMain().filter((c) => c.niveau === niveau);

  function vignette(c, i, jouee) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = jouee ? "jouee" : "dos verso";
    b.style.setProperty("--i", i);
    b.append(
      Object.assign(document.createElement("strong"), { textContent: TYPES[c.type] }),
      Object.assign(document.createElement("small"), { textContent: jouee ? c.texte : `${c.niveau} · ${SENS[c.sens] || c.sens}` })
    );
    b.addEventListener("click", () => ouvrir(c));
    return b;
  }

  function peindre() {
    const duo = jeu.sorte === "duo", main = pile === "main", restent = enMain(), jouees = jeu.jouees.map((id) => jeu.cartes.find((c) => c.id === id)).filter(Boolean).reverse();
    document.querySelectorAll("[data-pile]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b.dataset.pile === pile));
      b.textContent = b.dataset.pile === "main" ? `${duo ? "Pioche" : "Ma main"} (${restent.length})` : `Défausse (${jouees.length})`;
    });
    $("niveaux").classList.toggle("hidden", !duo || !main);
    document.querySelectorAll("[data-niveau]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.niveau === niveau)));

    /* Jeu complet : les cartes se tirent au hasard, elles ne s'étalent pas */
    const visibles = main ? (duo ? [] : restent) : jouees;
    $("pile").replaceChildren(...visibles.map((c, i) => vignette(c, i, !main)));
    $("btn-tirer").classList.toggle("hidden", !(duo && main) || !duNiveau().length);
    const vide = !main ? (jouees.length ? "" : "Aucune carte jouée pour l'instant.")
      : duo ? (duNiveau().length ? `${duNiveau().length} cartes vous attendent dans cette pile. Chacune peut être refusée.` : "Pile terminée ! Changez d'ambiance, ou reprenez une carte de la défausse.")
        : restent.length ? "" : "Main vide : vous avez tout joué. Bravo !";
    $("vide").textContent = vide;
    $("vide").classList.toggle("hidden", !vide);
    $("prolonger").classList.add("hidden");
    $("btn-rejouer").classList.toggle("hidden", !jeu.jouees.length);
    $("btn-rejouer").textContent = duo ? "Nouvelle partie" : "Reprendre mes 5 cartes";
    $("btn-soiree").classList.toggle("hidden", !duo);
  }
  document.querySelectorAll("[data-pile]").forEach((b) => b.addEventListener("click", () => { pile = b.dataset.pile; peindre(); }));
  document.querySelectorAll("[data-niveau]").forEach((b) => b.addEventListener("click", () => { niveau = b.dataset.niveau; peindre(); }));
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
    $("g-boutique").textContent = jouee && c.boutique ? `En boutique : ${c.boutique}` : "";
    $("g-boutique").classList.toggle("hidden", !$("g-boutique").textContent);
    $("g-jouer").textContent = jouee ? "Reprendre" : "Jouer, défausser";
    $("g-fermer").textContent = jouee ? "Fermer" : "Plus tard";
    $("grande").showModal();
  }
  const sablier = Grimoire.sablier($("g-sablier"), { gong: () => navigator.vibrate?.([120, 60, 220]) });
  $("g-jouer").addEventListener("click", () => {
    const reprise = jeu.jouees.includes(carte.id);
    jeu.jouees = reprise ? jeu.jouees.filter((id) => id !== carte.id) : [...jeu.jouees, carte.id];
    enregistrer();
    $("grande").close();
    peindre();
    if (reprise || !carte.boutique) return;
    $("prolonger").textContent = `Pour prolonger, en boutique : ${carte.boutique}`;
    $("prolonger").classList.remove("hidden");
  });
  $("g-fermer").addEventListener("click", () => $("grande").close());
  $("grande").addEventListener("close", () => sablier.arreter());

  /* ================= NOUVELLE PARTIE ================= */
  /* Les cartes reviennent dans la pioche ; l'échéance (jeu.fin) ne bouge pas. Aucun réseau nécessaire. */
  $("btn-rejouer").addEventListener("click", () => {
    const duo = jeu.sorte === "duo", fin = new Date(jeu.fin).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" });
    $("rejouer-titre").textContent = duo ? "Remélanger toutes les cartes ?" : "Reprendre vos 5 cartes ?";
    $("rejouer-texte").textContent = `${duo ? "Votre défausse retourne dans la pioche." : "Votre défausse revient dans votre main."} Votre accès reste ouvert jusqu'au ${fin}.`;
    $("rejouer-oui").textContent = duo ? "Nouvelle partie" : "Reprendre";
    $("rejouer-dialog").showModal();
  });
  $("rejouer-non").addEventListener("click", () => $("rejouer-dialog").close());
  $("rejouer-oui").addEventListener("click", () => {
    $("rejouer-dialog").close();
    if (jeu.fin <= Date.now()) return perime();
    jeu.jouees = [];
    jeu.distribuees = [];
    pile = "main";
    enregistrer();
    peindre();
  });

  /* ================= SOIRÉE DISTRIBUÉE PAR CE TÉLÉPHONE ================= */
  let mains = [], rang = -1, joueurs = 4, enCours = false;
  const sDialogue = $("soiree-dialog");
  $("soiree-joueurs").append(...[3, 4, 5, 6].map((n) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: n });
    b.addEventListener("click", () => { joueurs = n; peindreSoiree(); });
    return b;
  }));

  function peindreSoiree(texte = "") {
    const choix = rang < 0, derniere = rang === mains.length - 1;
    $("soiree-titre").textContent = choix ? "Combien de joueurs ?" : `Main ${rang + 1} sur ${mains.length}`;
    $("soiree-joueurs").classList.toggle("hidden", !choix);
    $("soiree-joueurs").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.textContent) === joueurs)));
    $("soiree-qr").classList.toggle("hidden", choix);
    $("soiree-ici").classList.toggle("hidden", choix);
    $("soiree-texte").textContent = texte || (choix ? "Chacun recevra 5 cartes secrètes sur son téléphone, jusqu'à la fin de votre accès." : "Un seul joueur scanne ce QR code, puis passez au suivant.");
    $("soiree-suite").textContent = choix ? "Distribuer" : derniere ? "Terminé" : "Main suivante";
    $("soiree-suite").disabled = enCours;
    if (choix) return QR.effacer($("soiree-qr"));
    const adresse = `${location.origin}/main.html#${mains[rang]}`;
    QR.dessiner($("soiree-qr"), adresse, { niveau: "Q" });
    $("soiree-ici").href = adresse;
  }
  $("btn-soiree").addEventListener("click", () => {
    mains = [];
    rang = -1;
    peindreSoiree();
    sDialogue.showModal();
  });
  $("soiree-fermer").addEventListener("click", () => sDialogue.close());
  sDialogue.addEventListener("close", () => QR.effacer($("soiree-qr")));
  $("soiree-suite").addEventListener("click", async () => {
    if (enCours) return;
    if (rang >= 0) {
      if (++rang === mains.length) return sDialogue.close();
      return peindreSoiree();
    }
    enCours = true;
    peindreSoiree("Le Djinn mélange…");
    let refus = "";
    try {
      const res = await fetch("/api/soiree", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jeton, joueurs, deja: jeu.distribuees || [] }) });
      if (res.status === 403) return perime();
      if (!res.ok) throw new Error(`statut ${res.status}`);
      const data = await res.json();
      mains = data.mains;
      jeu.distribuees = data.distribuees;
      enregistrer();
      rang = 0;
    } catch (err) {
      console.error("Distribution :", err.message);
      refus = "La distribution demande une connexion. Réessayez dans un instant.";
    } finally {
      enCours = false;
      if (sDialogue.open) peindreSoiree(refus);
    }
  });

  /* Un autre QR code scanné dans le même onglet ne change que la fin de l'adresse */
  addEventListener("hashchange", () => location.reload());
  navigator.serviceWorker?.register("/main-hors-ligne.js", { scope: "/main" }).catch(() => { /* la page ouverte fonctionne sans */ });
  charger();
})();
