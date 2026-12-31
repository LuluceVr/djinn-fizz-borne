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

  let jeu = null; /* { sorte, fin, cartes, jouees: [numéros] } */
  let pile = "main";
  let niveau = "Tendre";
  let carte = null;
  let battement = null;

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
    if ($("grande").open) $("grande").close();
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
    b.className = jouee ? "dos jouee" : "dos";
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
    $("g-entete").textContent = `${c.niveau} · ${TYPES[c.type]} · ${SENS[c.sens] || c.sens}`;
    $("g-texte").textContent = c.texte.replace(/ ([!?:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
    $("g-boutique").textContent = c.boutique ? `En boutique : ${c.boutique}` : "";
    $("g-chrono").classList.toggle("hidden", !c.duree);
    $("g-chrono").textContent = `Lancer le chrono · ${c.duree} s`;
    $("g-chrono").disabled = false;
    $("g-jouer").textContent = jouee ? "Reprendre cette carte" : "🎯 Jouer / Défausser cette carte";
    $("g-fermer").textContent = jouee ? "Fermer" : "La garder pour plus tard";
    $("grande").showModal();
  }
  $("g-jouer").addEventListener("click", () => {
    jeu.jouees = jeu.jouees.includes(carte.id) ? jeu.jouees.filter((id) => id !== carte.id) : [...jeu.jouees, carte.id];
    enregistrer();
    $("grande").close();
    peindre();
  });
  $("g-fermer").addEventListener("click", () => $("grande").close());
  $("grande").addEventListener("close", () => clearInterval(battement));

  $("g-chrono").addEventListener("click", () => {
    const fin = Date.now() + carte.duree * 1000;
    $("g-chrono").disabled = true;
    const battre = () => {
      const reste = Math.ceil((fin - Date.now()) / 1000);
      $("g-chrono").textContent = reste > 0 ? `${reste} s` : "Gong ! C'est terminé.";
      if (reste > 0) return;
      clearInterval(battement);
      navigator.vibrate?.([120, 60, 220]);
    };
    clearInterval(battement);
    battement = setInterval(battre, 200);
    battre();
  });

  /* Un autre QR code scanné dans le même onglet ne change que la fin de l'adresse */
  addEventListener("hashchange", () => location.reload());
  navigator.serviceWorker?.register("/main-hors-ligne.js", { scope: "/main" }).catch(() => { /* la page ouverte fonctionne sans */ });
  charger();
})();
