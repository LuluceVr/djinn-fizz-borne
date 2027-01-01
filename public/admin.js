/* Administration : connexion, réglages avec brouillon, code caisse. Aucun secret n'est gardé ici, hormis le jeton signé
   de la session, oublié à la fermeture de l'onglet. Le serveur revérifie tout. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const SESSION = "djinn_admin_v1";
  const RANG = { en: 0, es: 1 };
  const ESPACES = {
    animateur: ["L'Affiche Culte (écran d'accueil)", "animateur"],
    jeux: ["Jeux Coquins", "animateur"],
    professeur: ["Conseil Expert", "professeur"],
    voyant: ["Horoscope", "voyant"]
  };
  const NOMS = { accueils: "Mots d'accueil" };
  document.querySelectorAll("#reglages .champ, #reglages .bascule").forEach((c) => { NOMS[c.querySelector("input").id] = c.querySelector("label, b").textContent; });
  const SIMPLES = Object.keys(NOMS).filter((nom) => nom !== "accueils");

  let jeton = null;
  let serveur = null; /* { version, apercu, modifie, publies, brouillon, codeDefini } */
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

  async function appeler(corps) {
    let res;
    try {
      res = await fetch("/api/admin/reglages", corps
        ? { method: "PUT", headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` }, body: JSON.stringify({ version: serveur.version, ...corps }) }
        : { headers: { Authorization: `Bearer ${jeton}` } });
    } catch {
      return { error: "Connexion impossible. Vérifiez le réseau, puis réessayez." };
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      fermer(`${data.error}${modifies().length ? " Vos modifications non enregistrées restent dans cet onglet." : ""}`);
      return { ferme: true };
    }
    return res.ok ? data : { erreurs: {}, ...data, error: data.error || "Trop de demandes. Patientez une minute." };
  }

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
    if (modifies().length && !await confirmer("Quitter sans enregistrer ?", "Quitter", "Les modifications de cette page seront perdues.")) return;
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
  }

  /* ================= FORMULAIRE ================= */
  $("accueils").append(...Object.entries(ESPACES).map(([nom, [titre, portrait]]) => {
    const bloc = Object.assign(document.createElement("div"), { className: "parole" });
    const champ = Object.assign(document.createElement("textarea"), { id: `accueil-${nom}`, maxLength: 220 });
    bloc.append(
      Object.assign(document.createElement("img"), { src: `/images/portrait-${portrait}.jpg`, alt: "", width: 64, height: 64 }),
      Object.assign(document.createElement("label"), { htmlFor: champ.id, textContent: titre }),
      champ
    );
    champ.addEventListener("input", () => { (accueils[nom] ||= {})[langue] = champ.value; });
    return bloc;
  }));

  function peindreAccueils() {
    for (const nom of Object.keys(ESPACES)) {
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
    for (const nom of Object.keys(ESPACES)) for (const l of ["fr", "en", "es"]) {
      const phrase = (accueils[nom]?.[l] || "").replace(/\s+/g, " ").trim();
      if (phrase) (valeurs.accueils[nom] ||= {})[l] = phrase;
    }
    return valeurs;
  }

  const phrases = (a) => JSON.stringify(Object.keys(ESPACES).map((nom) => ["fr", "en", "es"].map((l) => a?.[nom]?.[l] || "")));
  const differents = (a, b) => Object.keys(NOMS).filter((nom) => (nom === "accueils" ? phrases(a[nom]) !== phrases(b[nom]) : !Object.is(a[nom], b[nom])));
  const modifies = () => (serveur ? differents(lire(), serveur.brouillon || serveur.publies) : []);

  function recevoir(data) {
    serveur = data;
    remplir(data.brouillon || data.publies);
    $("avis-apercu").classList.toggle("hidden", !data.apercu);
    $("derniere").textContent = `Dernière modification le ${new Date(data.modifie).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })}`;
    $("code-etat").textContent = data.codeDefini ? "Un code est enregistré ; il n'est jamais réaffiché." : "Aucun code valable n'est enregistré : le paiement auprès de l'équipe est fermé.";
    signaler({});
  }

  function signaler(erreurs) {
    document.querySelectorAll("#reglages .erreur:not([data-erreur])").forEach((e) => e.remove());
    document.querySelectorAll("#reglages [aria-invalid]").forEach((e) => { e.removeAttribute("aria-invalid"); e.removeAttribute("aria-describedby"); });
    document.querySelector('[data-erreur="accueils"]').textContent = erreurs.accueils || "";
    for (const [nom, message] of Object.entries(erreurs)) {
      const champ = nom !== "accueils" && $(nom);
      if (!champ) continue;
      const p = Object.assign(document.createElement("p"), { className: "erreur", id: `erreur-${nom}`, textContent: message });
      champ.setAttribute("aria-invalid", "true");
      champ.setAttribute("aria-describedby", p.id);
      (champ.closest(".unite") || champ).after(p);
    }
    const [premier] = Object.keys(erreurs);
    if (premier) (premier === "accueils" ? $("accueil-animateur") : $(premier)).focus();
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
  $("reglages").addEventListener("input", () => peindreEtat());
  $("reglages").addEventListener("submit", (e) => e.preventDefault());
  window.addEventListener("beforeunload", (e) => { if (jeton && modifies().length) e.preventDefault(); });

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
  document.querySelectorAll("section").forEach((s) => vigie.observe(s));

  if (jeton) entrer();
  else montrer("connexion");
})();
