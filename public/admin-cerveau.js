/* Cerveau du Djinn, hors brouillon : guides partagés avec Personal Shopper, ce que le Djinn sait de la boutique, garde-fous
   verrouillés, zone d'essai. Les personnages sont dans admin.js : ils suivent le brouillon. Le serveur recontrôle tout. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const { requete, confirmer, suivreVersion } = Administration;
  const noeud = (balise, champs = {}) => Object.assign(document.createElement(balise), champs);
  const CHAMPS = { titre: ["Titre", 200], theme: ["Thème", 120], contenu: ["Contenu", 12000] };
  /* Ce que l'essai lit sur la page, en plus de ce qui est enregistré */
  const ESSAYES = ["nom_etablissement", "adresse", "horaires", "services", "tours_gratuits", "personnalites"];

  const fiches = new Map(); /* numéro du guide → { guide, champs, peindre } */
  const saisi = ({ champs }) => Object.fromEntries(Object.entries(champs).map(([nom, c]) => [nom, c.value.trim()]));
  const change = (fiche) => Object.entries(saisi(fiche)).some(([nom, v]) => v !== fiche.guide[nom].replace(/\r\n?/g, "\n").trim());
  Administration.garder(() => [...fiches.values()].some(change));

  function signaler(racine, erreurs = {}) {
    racine.querySelectorAll(".champ > .erreur").forEach((e) => e.remove());
    racine.querySelectorAll("[aria-invalid]").forEach((e) => e.removeAttribute("aria-invalid"));
    for (const [id, message] of Object.entries(erreurs)) {
      const champ = $(id);
      if (!champ || !racine.contains(champ)) continue;
      champ.setAttribute("aria-invalid", "true");
      champ.after(noeud("p", { className: "erreur", textContent: message }));
    }
  }

  /* ================= GUIDES ================= */
  function creer(guide) {
    const bloc = noeud("details", { className: "guide" }), titre = noeud("summary"), corps = noeud("form", { className: "guide-champs", noValidate: true });
    const etat = noeud("p", { className: "aide" }), bouton = noeud("button", { type: "submit", className: "btn", textContent: "Enregistrer ce guide" });
    const annuler = noeud("button", { type: "button", className: "btn discret", textContent: "Annuler mes modifications" });
    etat.setAttribute("role", "status");
    const champs = Object.fromEntries(Object.entries(CHAMPS).map(([nom, [, max]]) => [nom, noeud(nom === "contenu" ? "textarea" : "input", { id: `guide-${guide.id}-${nom}`, maxLength: max })]));
    champs.contenu.rows = 16;
    const fiche = { guide, champs, bloc, peindre(message) {
      const modifie = change(fiche);
      titre.replaceChildren(fiche.guide.titre, ...modifie ? [noeud("em", { textContent: "non enregistré" })] : []);
      bouton.disabled = !modifie;
      annuler.classList.toggle("hidden", !modifie);
      etat.textContent = message ?? "";
    }, remplir() { for (const nom of Object.keys(CHAMPS)) champs[nom].value = fiche.guide[nom]; } };
    corps.append(...Object.entries(CHAMPS).map(([nom, [texte]]) => {
      const c = noeud("div", { className: "champ" });
      c.append(noeud("label", { htmlFor: champs[nom].id, textContent: texte }), champs[nom]);
      return c;
    }));
    const actions = noeud("div", { className: "guide-actions" });
    actions.append(etat, annuler, bouton);
    corps.append(actions);
    corps.addEventListener("input", () => fiche.peindre());
    annuler.addEventListener("click", () => { fiche.remplir(); signaler(corps); fiche.peindre(); });
    corps.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (bouton.disabled || !await confirmer("Enregistrer ce guide ?", "Enregistrer", "Il change aussitôt sur la borne, et sera mis à jour sous 5 minutes dans Personal Shopper.", [champs.titre.value.trim() || fiche.guide.titre])) return;
      bouton.disabled = true;
      etat.textContent = "Enregistrement…";
      const data = await requete("/api/admin/cerveau", { id: guide.id, empreinte: fiche.guide.empreinte, ...saisi(fiche) });
      if (data.ferme) return fiche.peindre();
      signaler(corps, data.erreurs);
      if (data.error) return fiche.peindre(data.error);
      suivreVersion(data.versionAvant, data.version);
      fiche.guide = data.guides.find((g) => g.id === guide.id);
      fiche.remplir();
      fiche.peindre("Enregistré. Mis à jour sous 5 minutes dans Personal Shopper.");
    });
    bloc.append(titre, corps);
    fiche.remplir();
    fiche.peindre();
    return fiche;
  }

  /* Une saisie en cours est gardée, avec l'empreinte du texte d'où elle part : si le guide a changé ailleurs, le serveur la refuse */
  async function charger() {
    const data = await requete("/api/admin/cerveau");
    if (data.ferme) return;
    $("guides-erreur").textContent = data.error || "";
    if (data.error) return;
    for (const guide of data.guides) {
      const fiche = fiches.get(guide.id);
      if (!fiche) fiches.set(guide.id, creer(guide));
      else if (!change(fiche)) { fiche.guide = guide; fiche.remplir(); fiche.peindre(); }
    }
    for (const id of fiches.keys()) if (!data.guides.some((g) => g.id === id)) fiches.delete(id);
    $("liste-guides").replaceChildren(...[...fiches.values()].map((f) => f.bloc));
    $("contexte").textContent = data.contexte;
    $("liste-garde-fous").replaceChildren(...data.gardeFous.map((t) => noeud("li", { textContent: t })));
  }
  Administration.surConnexion(charger);
  Administration.surEnvoi(charger);
  $("tab-cerveau").addEventListener("click", charger); /* un jeu ou un prix vient peut-être de changer */

  /* ================= ZONE D'ESSAI ================= */
  /* Seul **gras** est mis en forme, comme dans la bulle de la borne */
  function repondre(texte, origine) {
    $("essai-texte").replaceChildren(...texte.split(/\*\*(.+?)\*\*/).map((m, i) => (i % 2 ? noeud("strong", { textContent: m }) : m)));
    $("essai-origine").textContent = origine;
    $("essai-reponse").classList.remove("hidden");
  }
  $("form-essai").addEventListener("submit", async (e) => {
    e.preventDefault();
    const message = $("essai-question").value.trim(), persona = $("essai-espace").value, langue = $("essai-langue").value;
    $("essai-erreur").textContent = message ? "" : "Écrivez une question.";
    if (!message || $("btn-essai").disabled) return;
    const eclair = Repliques.eclair(message, persona);
    if (eclair) return repondre({ en: TRADUCTIONS[eclair.phrase][0], es: TRADUCTIONS[eclair.phrase][1] }[langue] || eclair.phrase, "Réponse immédiate de la borne : aucun appel à l'IA.");
    $("btn-essai").disabled = true;
    repondre("Le Djinn réfléchit…", "");
    const tous = Administration.lire(), modifies = [...fiches.values()].filter(change);
    const data = await requete("/api/admin/essai", {
      persona, message, langue, langueChoisie: true, reglages: Object.fromEntries(ESSAYES.map((nom) => [nom, tous[nom]])), guides: modifies.map((f) => ({ id: f.guide.id, ...saisi(f) }))
    }, "POST");
    $("btn-essai").disabled = false;
    if (data.ferme || data.error) {
      $("essai-reponse").classList.add("hidden");
      $("essai-erreur").textContent = data.error ? [data.error, ...Object.values(data.erreurs || {})].join(" ") : "";
      signaler($("liste-guides"), data.erreurs);
      return;
    }
    repondre(data.reponse, `Réponse de l'IA avec les textes de cette page${modifies.length ? ", guides non enregistrés compris" : ""}.${data.produits ? ` ${data.produits} produit${data.produits > 1 ? "s" : ""} du catalogue s'afficherai${data.produits > 1 ? "en" : ""}t à côté.` : ""}`);
  });
})();
