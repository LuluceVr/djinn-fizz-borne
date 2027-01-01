/* Administration : jeux, formules de vente, taux de TVA, cartes et visuels. Chaque enregistrement agit tout de suite ;
   le serveur refait tous les contrôles et refuse une ligne modifiée entre-temps sur un autre appareil. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const { requete, confirmer, suivreVersion } = Administration;
  const ROUTE = "/api/admin/catalogue";
  const NIVEAUX = ["Tendre", "Complice", "Audacieux"];
  const LANGUES = [["", "Français"], ["_en", "Anglais"], ["_es", "Espagnol"]];
  const SENS = { Toucher: "Toucher", Ouie: "Ouïe", Vue: "Vue", Odorat: "Odorat", Gout: "Goût" };
  const TYPES = { Action: "Action", Verite: "Vérité" };
  const MECANIQUES = {
    roue: ["Roue des Délices", "On tourne la roue, puis on joue une carte. Chaque carte réussie rapporte une étoile."],
    duel: ["Duel", "Les joueurs tirent chacun leur tour, avec des jokers pour passer une carte."],
    sens: ["Cartes des 5 Sens", "On choisit un sens, et la carte tirée le suit."],
    pioche: ["Pioche", "Une carte après l'autre, simplement. Convient à un nouveau paquet."],
    soiree: ["Soirée à plusieurs", "Chacun reçoit sa main de cartes sur son téléphone."]
  };
  const OPTIONS = { etoiles: "Étoiles pour gagner", jokers: "Jokers par joueur", cartes_par_main: "Cartes par joueur" };
  const ICONES = { "ico-roue": "Roue", "ico-duel": "Lunes", "ico-toucher": "Main", "ico-soiree": "Groupe", "ico-jeux": "Cartes", "ico-complice": "Flamme", "ico-etoile": "Étoile", "ico-horoscope": "Planète", "ico-musique": "Musique", "ico-ouie": "Oreille" };

  const PERSONNAGES = { animateur: "L'Animateur (affiches et jeux)", professeur: "Le Professeur (Conseil Expert)", voyant: "L'Astrologue (Horoscope)" };
  const POSES = { ferme: "Bouche fermée", ouvert: "Bouche ouverte", reflexion: "Réflexion", clindoeil: "Clin d'œil", emerveille: "Émerveillé" };
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const VISUELS = ["coffret", "costume", "affiche"];
  const ORDONNEES = ["jeux", "formules", "medias"];

  let catalogue = null, occupe = false;

  /* ================= PETITS OUTILS ================= */
  function el(balise, proprietes = {}, ...enfants) {
    const { classe, ...reste } = proprietes, e = document.createElement(balise);
    if (classe) e.className = classe;
    for (const [nom, v] of Object.entries(reste)) if (nom.includes("-") || nom === "for" || nom === "list") e.setAttribute(nom, v); else e[nom] = v;
    e.append(...enfants.filter((x) => x !== null && x !== undefined && x !== false));
    return e;
  }
  const bouton = (texte, action, proprietes = {}) => { const b = el("button", { type: "button", classe: "btn petit", textContent: texte, ...proprietes }); b.addEventListener("click", action); return b; };
  const euros = (n) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  const accord = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
  const sansAccent = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const enOrdre = (liste) => [...liste].sort((a, b) => a.ordre - b.ordre || a.id - b.id);

  /* Dessins de la borne, pris dans sa page : une seule source pour les icônes */
  async function chargerIcones() {
    if ($("icones")) return;
    const page = new DOMParser().parseFromString(await (await fetch("/")).text(), "text/html");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = "icones";
    svg.setAttribute("aria-hidden", "true");
    svg.append(...page.querySelectorAll("symbol"));
    document.body.append(svg);
  }
  function dessin(nom) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    svg.setAttribute("viewBox", "0 0 48 48");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("dessin");
    use.setAttribute("href", `#${nom}`);
    svg.append(use);
    return svg;
  }

  /* Mêmes calculs que le serveur, pour l'affichage seulement */
  function prix({ prix_eur, prix_ttc, taux_tva_id }) {
    const taux = Number(catalogue.taux.find((t) => t.id === taux_tva_id)?.taux) || 0, saisi = Math.round(Number(prix_eur) * 100);
    const ttc = prix_ttc ? saisi : Math.round(saisi * (1 + taux / 100)), ht = prix_ttc ? Math.round(ttc / (1 + taux / 100)) : saisi;
    return { ttc: ttc / 100, ht: ht / 100, tva: (ttc - ht) / 100, taux };
  }
  const interdite = (c) => /poppers/i.test(`${c.texte} ${c.suggestion_boutique}`);
  const telephoneSeul = (c) => c.niveau === "Audacieux" || c.telephone_seul;
  function compter({ paquet, niveaux, mecanique }) {
    const liste = catalogue.cartes.filter((c) => c.active && !interdite(c) && c.paquet === paquet && niveaux.includes(c.niveau));
    const duo = liste.filter((c) => c.public_cible !== "groupe");
    if (mecanique === "soiree") return accord(liste.filter((c) => c.public_cible === "groupe" || c.jouable_groupe).length, "carte") + " à distribuer";
    return `${accord(duo.filter((c) => !telephoneSeul(c)).length, "carte")} sur la borne, ${duo.length} sur le téléphone`;
  }
  const adresse = (cle) => (cle.startsWith("affiches/") ? `/${cle}` : `/visuels/${cle}`);
  const livree = (m) => Object.values(m.fichiers).some((f) => f.startsWith("affiches/"));
  const jourEcrit = (v) => `${Number(v.slice(3)) === 1 ? "1er" : Number(v.slice(3))} ${MOIS[v.slice(0, 2) - 1]}`;
  const paquets = () => [...new Set([...catalogue.cartes, ...catalogue.jeux].map((l) => l.paquet))].sort((a, b) => a.localeCompare(b, "fr"));

  /* ================= ENVOIS ================= */
  async function envoyer(corps, succes) {
    if (occupe) return { error: "Un enregistrement est déjà en cours." };
    occupe = true;
    $("catalogue-erreur").textContent = $("visuels-erreur").textContent = "";
    const data = await requete(ROUTE, corps);
    occupe = false;
    if (data.ferme || data.error) return data;
    suivreVersion(data.versionAvant, data.version);
    recevoir(data);
    $("catalogue-etat").textContent = corps.table === "medias" ? "" : succes;
    $("visuels-etat").textContent = corps.table === "medias" ? succes : "";
    return data;
  }
  const signaler = (data, table = "") => { if (data.error) $(table === "medias" ? "visuels-erreur" : "catalogue-erreur").textContent = [data.error, ...Object.values(data.erreurs || {})].join(" "); };
  const nomme = (ligne) => ligne.titre || ligne.libelle || (ligne.id ? `Carte ${ligne.id}` : "La carte");

  async function basculer(table, ligne) {
    const champ = table === "cartes" ? "active" : "actif", visible = !ligne[champ];
    signaler(await envoyer({ action: "enregistrer", table, id: ligne.id, revision: ligne.revision, valeurs: { ...ligne, [champ]: visible } }, `« ${nomme(ligne)} » : ${visible ? "visible" : "masqué"}. La borne suit en 30 secondes au plus.`), table);
  }
  /* Les visuels se classent entre ceux du même usage ; le serveur attend toujours la liste entière */
  async function deplacer(table, id, pas) {
    const { usage } = catalogue[table].find((l) => l.id === id), tous = enOrdre(catalogue[table]);
    const ids = [...tous.filter((l) => l.usage !== usage), ...tous.filter((l) => l.usage === usage)].map((l) => l.id), i = ids.indexOf(id);
    [ids[i], ids[i + pas]] = [ids[i + pas], ids[i]];
    signaler(await envoyer({ action: "ordonner", table, ids }, "Ordre enregistré."), table);
    const sens = pas < 0 ? "monter" : "descendre";
    const rang = document.querySelector(`[data-ligne="${table}-${id}"]`);
    (rang?.querySelector(`[data-sens="${sens}"]:enabled`) || rang?.querySelector("[data-sens]:enabled"))?.focus();
  }

  /* ================= LISTES ================= */
  function rang(table, ligne, { avant, titre, details = [], alertes = [], apres, actions = [] }, i, total) {
    const visible = table === "cartes" ? ligne.active : ligne.actif;
    const fleche = (sens, pas, signe) => bouton(signe, () => deplacer(table, ligne.id, pas), { disabled: i + pas < 0 || i + pas >= total, "data-sens": sens, "aria-label": `${sens === "monter" ? "Monter" : "Descendre"} « ${nomme(ligne)} »` });
    return el("li", { classe: visible ? "rang" : "rang masque", "data-ligne": `${table}-${ligne.id}` },
      avant || null,
      el("div", { classe: "rang-texte" }, el("h3", { textContent: titre }), ...details.map((d) => el("p", { textContent: d })), ...alertes.map((a) => el("p", { classe: "alerte", textContent: a }))),
      apres || null,
      el("div", { classe: "rang-actions" },
        ORDONNEES.includes(table) && fleche("monter", -1, "↑"), ORDONNEES.includes(table) && fleche("descendre", 1, "↓"),
        ...actions,
        bouton(visible ? "Masquer" : "Afficher", () => basculer(table, ligne)),
        table !== "medias" && bouton("Dupliquer", () => dupliquer(table, ligne)),
        bouton("Modifier", () => editer(table, ligne), { "aria-label": `Modifier « ${nomme(ligne)} »` })));
  }

  function peindreJeux() {
    const liste = enOrdre(catalogue.jeux), vendus = new Set(catalogue.formules.filter((f) => f.actif).flatMap((f) => f.jeux));
    $("liste-jeux").replaceChildren(...liste.map((j, i) => rang("jeux", j, {
      avant: dessin(j.icone), titre: j.titre,
      details: [`${MECANIQUES[j.mecanique][0]}, ${j.joueurs_min === j.joueurs_max ? j.joueurs_min : `${j.joueurs_min} à ${j.joueurs_max}`} joueurs. Paquet « ${j.paquet} » : ${compter(j)}.`],
      alertes: [!j.actif && "Masqué : absent de la borne.", j.gratuit && "Gratuit : jouable sans payer.", j.actif && !j.gratuit && !vendus.has(j.id) && "Dans aucune formule visible : les clients ne peuvent pas l'acheter."].filter(Boolean),
      actions: [!j.gratuit && bouton("Vendre ce jeu seul", () => editer("formules", { ...MODELES.formules(), titre: j.titre, titre_en: j.titre_en, titre_es: j.titre_es, jeux: [j.id] }))]
    }, i, liste.length)));
  }
  function peindreFormules() {
    const liste = enOrdre(catalogue.formules), nom = new Map(catalogue.jeux.map((j) => [j.id, j]));
    $("liste-formules").replaceChildren(...liste.map((f, i) => {
      const p = prix(f), visibles = f.jeux.filter((id) => nom.get(id)?.actif);
      return rang("formules", f, {
        titre: f.titre, details: [f.jeux.map((id) => nom.get(id)?.titre || `Jeu ${id}`).join(", ") + `. Accès de ${accord(f.heures, "heure")}.`],
        alertes: [!f.actif && "Masquée : pas en vente.", f.actif && !visibles.length && "Pas en vente : tous ses jeux sont masqués."].filter(Boolean),
        apres: el("p", { classe: "montant" }, el("b", { textContent: `${euros(p.ttc)} TTC` }), ` ${euros(p.ht)} HT, TVA ${p.taux.toLocaleString("fr-FR")} %`)
      }, i, liste.length);
    }));
  }
  function peindreTaux() {
    $("liste-taux").replaceChildren(...[...catalogue.taux].sort((a, b) => a.taux - b.taux).map((t) => {
      const usages = catalogue.formules.filter((f) => f.taux_tva_id === t.id).map((f) => f.titre);
      return rang("taux", t, { titre: `${Number(t.taux).toLocaleString("fr-FR")} %`, details: [t.libelle, usages.length ? `Utilisé par : ${usages.join(", ")}.` : "Utilisé par aucune formule."], alertes: t.actif ? [] : ["Masqué : plus proposé pour une nouvelle formule."] });
    }));
  }

  function peindreVisuels() {
    for (const usage of VISUELS) {
      const liste = enOrdre(catalogue.medias).filter((m) => m.usage === usage);
      $(`liste-${usage}`).replaceChildren(...liste.map((m, i) => {
        const jeux = catalogue.jeux.filter((j) => j.coffret_id === m.id).map((j) => j.titre);
        const details = {
          coffret: () => [jeux.length ? `Utilisé par : ${jeux.join(", ")}.` : "Utilisé par aucun jeu.", m.avec_titre ? "Le nom du jeu s'écrit dessus." : ""],
          costume: () => [PERSONNAGES[m.personnage], m.debut ? `Chaque année, du ${jourEcrit(m.debut)} au ${jourEcrit(m.fin)}.` : "Toute l'année.", `${accord(Object.keys(m.fichiers).length, "pose")} sur 5.`],
          affiche: () => [livree(m) ? "Livrée avec la borne." : ""]
        }[usage]().filter(Boolean);
        return rang("medias", m, {
          avant: el("img", { classe: `vignette ${usage}`, src: adresse(m.fichiers.image || m.fichiers.ferme), alt: "", loading: "lazy" }), titre: m.titre, details,
          alertes: [!m.actif && (jeux.length ? "Masqué : ces jeux montrent le coffret d'origine." : "Masqué : absent de la borne.")].filter(Boolean),
          actions: [!m.actif && !livree(m) && bouton("Supprimer", () => supprimer(m), { classe: "btn petit discret" })]
        }, i, liste.length);
      }), ...liste.length ? [] : [el("li", { classe: "suite", textContent: usage === "coffret" ? "Aucun coffret sur mesure : chaque jeu montre le coffret d'origine." : usage === "costume" ? "Aucun costume : le Djinn porte ses images d'origine." : "Aucune affiche." })]);
    }
  }
  async function supprimer(m) {
    if (!await confirmer(`Supprimer « ${m.titre} » ?`, "Supprimer", "Le visuel et ses images sont effacés pour de bon.")) return;
    signaler(await envoyer({ action: "supprimer", table: "medias", id: m.id, revision: m.revision }, `« ${m.titre} » : supprimé.`), "medias");
  }

  const PAS = 40;
  let montrees = PAS;
  function peindreCartes() {
    const mots = sansAccent($("filtre-texte").value.trim()), [paquet, niveau, type, lieu] = ["paquet", "niveau", "type", "lieu"].map((f) => $(`filtre-${f}`).value);
    const LIEUX = { borne: (c) => c.active && !telephoneSeul(c) && c.public_cible !== "groupe", telephone: telephoneSeul, groupe: (c) => c.jouable_groupe || c.public_cible === "groupe", masquee: (c) => !c.active, revoir: (c) => c.a_revoir };
    const liste = catalogue.cartes.filter((c) => (!mots || String(c.id) === mots || sansAccent(`${c.texte} ${c.suggestion_boutique}`).includes(mots))
      && (!paquet || c.paquet === paquet) && (!niveau || c.niveau === niveau) && (!type || c.type === type) && (!lieu || LIEUX[lieu](c)));
    const revoir = catalogue.cartes.filter((c) => c.a_revoir).length;
    $("cartes-compte").textContent = `${accord(liste.length, "carte")} sur ${catalogue.cartes.length}.${revoir ? ` ${revoir} avec une traduction à revoir.` : ""}`;
    $("liste-cartes").replaceChildren(...liste.slice(0, montrees).map((c) => rang("cartes", c, {
      avant: el("span", { classe: `pastille ${c.niveau.toLowerCase()}`, textContent: c.id }), titre: c.texte,
      details: [[c.niveau, TYPES[c.type], SENS[c.sens_ou_zone], c.duree_sec ? `${c.duree_sec} s` : "", c.paquet, telephoneSeul(c) && "téléphone seulement", c.public_cible === "groupe" ? "réservée aux groupes" : c.jouable_groupe && "jouable en groupe"].filter(Boolean).join(" · ")],
      alertes: [!c.active && "Masquée.", c.a_revoir && "Traduction à revoir : la carte s'affiche en français dans les autres langues.", interdite(c) && "Jamais tirée : les poppers ont une contre-indication médicale."].filter(Boolean)
    })), ...liste.length > montrees ? [el("li", { classe: "suite" }, bouton(`Afficher ${Math.min(PAS, liste.length - montrees)} cartes de plus`, () => { montrees += PAS; peindreCartes(); }))] : []);
  }
  ["texte", "paquet", "niveau", "type", "lieu"].forEach((f) => $(`filtre-${f}`).addEventListener("input", () => { montrees = PAS; peindreCartes(); }));

  function recevoir(data) {
    catalogue = data;
    const choisi = $("filtre-paquet").value;
    $("filtre-paquet").replaceChildren(new Option("Tous les paquets", ""), ...paquets().map((p) => new Option(p, p, false, p === choisi)));
    peindreJeux(); peindreFormules(); peindreTaux(); peindreCartes(); peindreVisuels();
  }
  async function charger() {
    await chargerIcones().catch(() => {}); /* sans les dessins, tout reste utilisable */
    const data = await requete(ROUTE);
    if (data.ferme) return;
    $("catalogue-erreur").textContent = $("visuels-erreur").textContent = data.error || "";
    if (!data.error) recevoir(data);
  }
  Administration.surConnexion(() => { if (!editeur.open) charger(); });
  ["catalogue", "visuels"].forEach((o) => $(`tab-${o}`).addEventListener("click", () => { if (!catalogue) charger(); }));

  /* ================= ÉDITEUR ================= */
  const editeur = $("editeur");
  let courant = null, lecteurs = {}, origine = "", envois = 0;
  const MODELES = {
    jeux: () => ({ titre: "", titre_en: "", titre_es: "", accroche: "", accroche_en: "", accroche_es: "", regles: [], regles_en: [], regles_es: [], mecanique: "pioche", icone: "ico-jeux", joueurs_min: 2, joueurs_max: 2, paquet: "Classique", niveaux: NIVEAUX, gratuit: false, actif: false, reglages: {}, coffret_id: null }),
    formules: () => ({ titre: "", titre_en: "", titre_es: "", prix_eur: "", prix_ttc: true, taux_tva_id: enOrdre(catalogue.formules)[0]?.taux_tva_id ?? catalogue.taux[0]?.id, jeux: [], heures: 24, actif: false }),
    taux: () => ({ libelle: "", taux: "", actif: true }),
    cartes: () => ({ texte: "", texte_en: "", texte_es: "", suggestion_boutique: "", suggestion_en: "", suggestion_es: "", niveau: "Tendre", type: "Action", sens_ou_zone: "Toucher", duree_sec: 0, paquet: $("filtre-paquet").value || "Classique", active: false, telephone_seul: false, jouable_groupe: false, public_cible: "duo" }),
    medias: (usage) => ({ usage, titre: "", fichiers: {}, personnage: usage === "costume" ? "animateur" : null, debut: null, fin: null, avec_titre: false, actif: false })
  };
  const TITRES = { jeux: ["Nouveau jeu", "Modifier le jeu"], formules: ["Nouvelle formule", "Modifier la formule"], taux: ["Nouveau taux de TVA", "Modifier le taux"], cartes: ["Nouvelle carte", "Modifier la carte"], medias: ["Nouveau visuel", "Modifier le visuel"] };
  /* Champs traduits : nom français → [anglais, espagnol] */
  const TRADUITS = { jeux: ["titre", "accroche", "regles"], formules: ["titre"], taux: [], cartes: ["texte", "suggestion_boutique"], medias: [] };
  const traduit = (nom, suffixe) => (nom === "suggestion_boutique" && suffixe ? `suggestion${suffixe}` : nom + suffixe);

  /* Chaque constructeur pose son champ et dit comment le lire */
  function cadre(nom, titre, controle, aide) {
    controle.id ||= `e-${nom}`;
    return el("div", { classe: "champ", "data-champ": nom }, el("label", { for: controle.id, textContent: titre }), controle, aide && el("small", { textContent: aide }), el("p", { classe: "erreur" }));
  }
  const C = {
    texte(nom, titre, valeur, { max, aide, liste, long } = {}) {
      const c = el(long ? "textarea" : "input", { id: `e-${nom}`, value: valeur ?? "", maxLength: max, autocomplete: "off", ...liste && { list: `l-${nom}` } });
      lecteurs[nom] = () => c.value;
      return el("div", { classe: long ? "large" : "" }, cadre(nom, titre, c, aide), liste && el("datalist", { id: `l-${nom}` }, ...liste.map((v) => new Option(v, v))));
    },
    nombre(nom, titre, valeur, { min, max, step = 1, unite, aide } = {}) {
      const c = el("input", { id: `e-${nom}`, type: "number", min, max, step, value: valeur, inputMode: step < 1 ? "decimal" : "numeric" });
      lecteurs[nom] = () => (c.value === "" ? null : c.valueAsNumber);
      const bloc = cadre(nom, titre, c, aide), ligne = el("span", { classe: "unite" });
      c.replaceWith(ligne);
      ligne.append(c, unite ? el("i", { textContent: unite }) : "");
      return bloc;
    },
    choix(nom, titre, valeur, options, aide, lire = (v) => v) {
      const c = el("select", { id: `e-${nom}` }, ...options.map(([v, t]) => new Option(t, v, false, v === valeur)));
      lecteurs[nom] = () => lire(c.value);
      return cadre(nom, titre, c, aide);
    },
    bascule(nom, titre, valeur, aide) {
      const c = el("input", { id: `e-${nom}`, type: "checkbox", checked: Boolean(valeur) });
      lecteurs[nom] = () => c.checked;
      return el("div", { classe: "champ", "data-champ": nom }, el("label", { classe: "bascule" }, c, el("span", {}, el("b", { textContent: titre }), aide && el("small", { textContent: aide }))), el("p", { classe: "erreur" }));
    },
    /* Plusieurs cases, ou une seule (type « radio ») */
    groupe(nom, titre, valeur, options, { type = "checkbox", aide, images } = {}) {
      const cases = options.map(([v, t]) => [v, el("input", { type, name: `e-${nom}`, checked: type === "radio" ? v === valeur : valeur.includes(v) }), t]);
      lecteurs[nom] = () => { const choix = cases.filter(([, c]) => c.checked).map(([v]) => v); return type === "radio" ? choix[0] : choix; };
      return el("fieldset", { classe: "champ large", "data-champ": nom }, el("legend", { textContent: titre }), el("div", { classe: images ? "pilules images" : "pilules" }, ...cases.map(([v, c, t]) => el("label", {}, c, images && dessin(v), el("span", { textContent: t })))), aide && el("small", { textContent: aide }), el("p", { classe: "erreur" }));
    },
    /* L'image part dès qu'elle est choisie ; le serveur la redessine, et c'est ce résultat qui s'affiche */
    image(nom, titre, valeur, { usage, facultatif } = {}) {
      let cle = valeur || "";
      const pour = courant, c = el("input", { id: `e-${nom}`, type: "file", accept: "image/jpeg,image/png,image/webp", classe: "choix-fichier" });
      const photo = el("img", { alt: "" }), etat = el("small", { role: "status" }), retirer = bouton("Retirer", () => { cle = ""; c.value = ""; peindre(); c.dispatchEvent(new Event("input", { bubbles: true })); }, { classe: "btn petit discret" });
      const libelle = el("label", { for: c.id, classe: "btn petit" });
      const bloc = el("div", { classe: "champ image", "data-champ": nom }, el("span", { classe: "image-titre", textContent: titre }), el("div", { classe: `image-cadre ${usage}` }, photo), c, libelle, facultatif && retirer, etat, el("p", { classe: "erreur" }));
      function peindre(texte = facultatif && !cle ? "Facultatif : la bouche fermée la remplace." : "") {
        photo.classList.toggle("hidden", !cle);
        if (cle) photo.src = adresse(cle); else photo.removeAttribute("src");
        libelle.textContent = cle ? "Remplacer" : "Choisir une image";
        retirer.classList.toggle("hidden", !cle);
        etat.textContent = texte;
      }
      c.addEventListener("change", async () => {
        const [fichier] = c.files;
        if (!fichier) return;
        envois++;
        $("editeur-enregistrer").disabled = c.disabled = true;
        etat.textContent = "Préparation et envoi…";
        bloc.querySelector(".erreur").textContent = "";
        let data;
        try { data = await requete(`/api/admin/visuels?usage=${usage}`, await ImageAdmin.preparer(fichier, { transparence: usage === "costume" }), "POST"); } catch (err) { data = { error: err.message }; }
        envois--;
        if (pour !== courant) return; /* fiche fermée entre-temps */
        $("editeur-enregistrer").disabled = envois > 0;
        c.disabled = false;
        c.value = "";
        if (data.ferme) return peindre();
        if (data.error) { peindre(); bloc.querySelector(".erreur").textContent = data.error; return; }
        cle = data.cle;
        peindre(`Image vérifiée, ${Math.max(1, Math.round(data.poids / 1024))} Ko.`);
        if ($("e-titre") && !$("e-titre").value) $("e-titre").value = fichier.name.replace(/\.\w+$/, "").replace(/[-_]+/g, " ").trim().slice(0, 60);
        accorder();
      });
      lecteurs[nom] = () => cle;
      peindre();
      return bloc;
    },
    /* Jour et mois, valables chaque année ; vide : toute l'année */
    jour(nom, titre, valeur) {
      const [mois, jour] = (valeur || "-").split("-");
      const j = el("select", { id: `e-${nom}` }, new Option("Jour", ""), ...Array.from({ length: 31 }, (_, i) => { const v = String(i + 1).padStart(2, "0"); return new Option(i + 1, v, false, v === jour); }));
      const m = el("select", { "aria-label": `${titre} : mois` }, new Option("Mois", ""), ...MOIS.map((t, i) => { const v = String(i + 1).padStart(2, "0"); return new Option(t, v, false, v === mois); }));
      lecteurs[nom] = () => (j.value || m.value ? `${m.value}-${j.value}` : null);
      const bloc = cadre(nom, titre, j), ligne = el("span", { classe: "unite jour" });
      j.replaceWith(ligne);
      ligne.append(j, m);
      return bloc;
    },
    /* Français, anglais et espagnol côte à côte */
    langues(nom, titre, ligne, { max, lignes, aide } = {}) {
      return el("fieldset", { classe: "champ large trois" }, el("legend", { textContent: titre }), ...LANGUES.map(([suffixe, langue]) => {
        const cle = traduit(nom, suffixe), valeur = ligne[cle];
        const c = el(max > 60 || lignes ? "textarea" : "input", { id: `e-${cle}`, value: lignes ? (valeur || []).join("\n") : valeur ?? "", lang: ["fr", "en", "es"][LANGUES.findIndex(([s]) => s === suffixe)], autocomplete: "off", ...!lignes && { maxLength: max } });
        if (lignes) c.rows = 6;
        lecteurs[cle] = () => (lignes ? c.value.split("\n").map((l) => l.trim()).filter(Boolean) : c.value);
        const bloc = cadre(cle, langue, c), compte = el("small", { classe: "compte" });
        const compter = () => { compte.textContent = lignes ? `${lecteurs[cle]().length} règle(s) sur ${lignes}` : `${c.value.length} / ${max}`; };
        c.addEventListener("input", compter);
        compter();
        bloc.insertBefore(compte, bloc.lastChild);
        return bloc;
      }), aide && el("small", { textContent: aide }));
    }
  };
  const lireEditeur = () => Object.fromEntries(Object.entries(lecteurs).map(([nom, lire]) => [nom, lire()]));
  const valeursDe = (v) => {
    const { relue, ...valeurs } = v, reglages = {};
    for (const nom of Object.keys(OPTIONS)) if (nom in valeurs) { if (nom in (catalogue.mecaniques[v.mecanique]?.options || {})) reglages[nom] = valeurs[nom]; delete valeurs[nom]; }
    if (courant.table === "medias") {
      const fichiers = {};
      for (const nom of Object.keys(valeurs)) if (nom.startsWith("fichier_")) { if (valeurs[nom]) fichiers[nom.slice(8)] = valeurs[nom]; delete valeurs[nom]; }
      return { usage: courant.usage, ...valeurs, fichiers };
    }
    return courant.table === "jeux" ? { ...valeurs, reglages } : valeurs;
  };

  const FORMES = {
    jeux: (l) => [
      C.langues("titre", "Nom du jeu", l, { max: 40 }),
      C.langues("accroche", "Accroche du menu", l, { max: 90 }),
      C.langues("regles", "Règles, une par ligne", l, { lignes: 4, aide: "Quatre règles au plus, de 110 caractères chacune, pour tenir sur la carte." }),
      C.choix("mecanique", "Mécanique", l.mecanique, Object.entries(MECANIQUES).map(([v, [t]]) => [v, t]), " "),
      ...Object.entries(catalogue.mecaniques).flatMap(([, { options }]) => Object.entries(options)).map(([nom, [defaut, min, max]]) => C.nombre(nom, OPTIONS[nom] || nom, l.reglages?.[nom] ?? defaut, { min, max, aide: `De ${min} à ${max}.` })),
      C.nombre("joueurs_min", "Joueurs au minimum", l.joueurs_min, { min: 2, max: 8 }),
      C.nombre("joueurs_max", "Joueurs au maximum", l.joueurs_max, { min: 2, max: 8 }),
      C.texte("paquet", "Paquet de cartes", l.paquet, { max: 40, liste: paquets(), aide: " " }),
      C.groupe("niveaux", "Niveaux des cartes", l.niveaux, NIVEAUX.map((n) => [n, n]), { aide: "Les Audacieuses ne s'affichent que sur le téléphone des clients." }),
      C.groupe("icone", "Icône", l.icone, catalogue.icones.map((i) => [i, ICONES[i] || i]), { type: "radio", images: true }),
      C.choix("coffret_id", "Coffret", String(l.coffret_id ?? ""), [["", "Coffret d'origine"], ...enOrdre(catalogue.medias).filter((m) => m.usage === "coffret").map((m) => [String(m.id), m.actif ? m.titre : `${m.titre} (masqué)`])], "Les coffrets s'ajoutent dans l'onglet « Visuels ».", (v) => (v ? Number(v) : null)),
      C.bascule("gratuit", "Jeu gratuit", l.gratuit, "Jouable sans payer, sur la borne seulement."),
      C.bascule("actif", "Visible sur la borne", l.actif)
    ],
    formules: (l) => [
      C.langues("titre", "Nom de la formule", l, { max: 40 }),
      C.groupe("jeux", "Jeux ouverts par cette formule", l.jeux, enOrdre(catalogue.jeux).map((j) => [j.id, j.actif ? j.titre : `${j.titre} (masqué)`])),
      C.nombre("prix_eur", "Prix", l.prix_eur, { min: 1, max: 100, step: 0.01, unite: "€" }),
      C.groupe("prix_ttc", "Ce prix est", l.prix_ttc, [[true, "TTC"], [false, "HT"]], { type: "radio" }),
      C.choix("taux_tva_id", "Taux de TVA", String(l.taux_tva_id), catalogue.taux.filter((t) => t.actif || t.id === l.taux_tva_id).map((t) => [String(t.id), `${Number(t.taux).toLocaleString("fr-FR")} % (${t.libelle})`]), "", Number),
      C.nombre("heures", "Durée de l'accès", l.heures, { min: 1, max: 72, unite: "heures", aide: "Ne change pas les accès déjà vendus." }),
      C.bascule("actif", "En vente sur la borne", l.actif)
    ],
    taux: (l) => [
      C.nombre("taux", "Taux", l.taux, { min: 0, max: 100, step: 0.01, unite: "%" }),
      C.texte("libelle", "Nom", l.libelle, { max: 40, aide: "Par exemple : taux normal, taux réduit." }),
      C.bascule("actif", "Proposé pour les formules", l.actif)
    ],
    medias: (l) => [
      C.texte("titre", "Nom", l.titre, { max: 60, aide: l.usage === "affiche" ? "Affiché sous l'image dans le Studio." : "Pour vous y retrouver : il ne s'affiche pas sur la borne." }),
      ...l.usage === "costume" ? [
        C.choix("personnage", "Personnage", l.personnage, Object.entries(PERSONNAGES)),
        C.jour("debut", "Début de la saison", l.debut), C.jour("fin", "Fin de la saison", l.fin),
        el("p", { classe: "large aide", textContent: "Sans dates, le costume vaut toute l'année. Images carrées, de préférence détourées (fond transparent), avec le visage au même endroit dans chaque pose." }),
        el("div", { classe: "large poses" }, ...Object.entries(POSES).map(([pose, nom]) => C.image(`fichier_${pose}`, nom, l.fichiers[pose], { usage: "costume", facultatif: !["ferme", "ouvert"].includes(pose) })))
      ] : [C.image("fichier_image", l.usage === "coffret" ? "Image de la boîte" : "Affiche", l.fichiers.image, { usage: l.usage })],
      ...l.usage === "coffret" ? [C.bascule("avec_titre", "Écrire le nom du jeu dessus", l.avec_titre, "À couper si le nom est déjà dans l'image.")] : [],
      C.bascule("actif", "Visible sur la borne", l.actif)
    ],
    cartes: (l) => [
      C.langues("texte", "Texte de la carte", l, { max: catalogue.longueurCarte }),
      C.langues("suggestion_boutique", "Suggestion de la boutique (facultatif)", l, { max: 80 }),
      C.groupe("niveau", "Niveau", l.niveau, NIVEAUX.map((n) => [n, n]), { type: "radio" }),
      C.groupe("type", "Type", l.type, Object.entries(TYPES), { type: "radio" }),
      C.choix("sens_ou_zone", "Sens", l.sens_ou_zone, Object.entries(SENS)),
      C.nombre("duree_sec", "Durée du sablier", l.duree_sec, { min: 0, max: 300, unite: "secondes", aide: "0 : pas de sablier." }),
      C.texte("paquet", "Paquet", l.paquet, { max: 40, liste: paquets(), aide: "Un nouveau nom crée un nouveau paquet." }),
      C.choix("public_cible", "Pour qui", l.public_cible, [["duo", "Un couple"], ["groupe", "Un groupe seulement"]]),
      C.bascule("telephone_seul", "Téléphone seulement", l.telephone_seul, "Jamais sur l'écran public. Obligatoire pour une Audacieuse."),
      C.bascule("jouable_groupe", "Jouable en groupe", l.jouable_groupe, "Peut compléter les mains d'une soirée."),
      C.bascule("active", "Carte en jeu", l.active),
      ...l.id ? [C.bascule("relue", "Traductions relues", !l.a_revoir, "Décoché après un changement du français : les autres langues affichent alors le français.")] : []
    ]
  };

  function editer(table, ligne) {
    courant = { table, id: ligne.id ?? null, revision: ligne.revision, usage: ligne.usage };
    lecteurs = {};
    envois = 0;
    $("editeur-enregistrer").disabled = false;
    Langue.choisir("fr");
    $("editeur-titre").textContent = TITRES[table][courant.id ? 1 : 0] + (table === "cartes" && courant.id ? ` ${courant.id}` : "");
    $("editeur-champs").replaceChildren(...FORMES[table](ligne),
      ...TRADUITS[table].length ? [el("div", { classe: "large traduire" }, bouton("Proposer la traduction", traduire, { id: "btn-traduire" }), el("small", { textContent: "L'IA propose l'anglais et l'espagnol à partir du français. Relisez avant d'enregistrer." }))] : []);
    $("editeur-erreur").textContent = "";
    $("apercu").classList.toggle("hidden", table === "taux");
    $("apercu").dataset.table = table;
    if (!editeur.open) editeur.showModal();
    editeur.scrollTop = 0;
    accorder();
    origine = JSON.stringify(lireEditeur());
  }
  function dupliquer(table, { id, revision, ...ligne }) {
    const copie = { ...ligne, [table === "cartes" ? "active" : "actif"]: false };
    for (const nom of table === "cartes" ? [] : ["titre", "libelle"]) if (copie[nom]) copie[nom] = `${copie[nom].slice(0, 32)} (copie)`;
    editer(table, copie);
  }
  document.querySelectorAll("[data-nouveau]").forEach((b) => b.addEventListener("click", () => {
    const nom = b.dataset.nouveau, table = VISUELS.includes(nom) ? "medias" : nom;
    if (catalogue) editer(table, MODELES[table](nom));
  }));

  /* Ce qui dépend d'un autre champ : réglages de la mécanique, cases imposées, prix, aperçu */
  function accorder() {
    const v = lireEditeur(), aide = (nom, texte) => { $("editeur-champs").querySelector(`[data-champ="${nom}"] small`).textContent = texte; };
    if (courant.table === "jeux") {
      const { options } = catalogue.mecaniques[v.mecanique];
      for (const nom of Object.keys(OPTIONS)) $("editeur-champs").querySelector(`[data-champ="${nom}"]`)?.classList.toggle("hidden", !(nom in options));
      aide("mecanique", MECANIQUES[v.mecanique][1]);
      aide("paquet", `${compter(v)}.`);
    }
    if (courant.table === "cartes") {
      const imposer = (id, oui) => { const c = $(`e-${id}`); if (oui) c.checked = true; c.disabled = oui; };
      imposer("telephone_seul", v.niveau === "Audacieux");
      imposer("jouable_groupe", v.public_cible === "groupe");
    }
    peindreApercu();
  }

  function peindreApercu() {
    const { table, usage } = courant, v = lireEditeur();
    $("apercu-prix").textContent = "";
    if (table === "medias") {
      const cle = v.fichier_image || v.fichier_ferme, noms = { coffret: "Le coffret sur la borne", costume: "Le Djinn sur la borne", affiche: "L'affiche dans le Studio" };
      $("apercu-visuel").className = `apercu-visuel ${usage}`;
      $("apercu-visuel").replaceChildren(...cle ? [el("img", { src: adresse(cle), alt: "" })] : [], ...v.avec_titre ? [el("strong", { textContent: "Nom du jeu" })] : []);
      $("apercu-prix").replaceChildren(el("span", { textContent: noms[usage] }));
      return;
    }
    $("apercu-langues").replaceChildren(...[["fr", "FR"], ["en", "EN"], ["es", "ES"]].map(([code, nom]) => bouton(nom, () => { Langue.choisir(code); peindreApercu(); $("apercu-langues").querySelector("[aria-pressed=true]").focus(); }, { classe: "", "aria-pressed": String(Langue.code === code) })));
    const suffixe = Langue.code === "fr" ? "" : `_${Langue.code}`, dire = (nom) => (v[traduit(nom, suffixe)]?.length ? v[traduit(nom, suffixe)] : v[nom]);
    if (table === "formules") {
      const p = prix(v);
      $("apercu-prix").replaceChildren(el("b", { textContent: dire("titre") || "Nom de la formule" }), ...v.prix_eur > 0
        ? [el("strong", { textContent: `${euros(p.ttc)} TTC` }), el("span", { textContent: `${euros(p.ht)} HT + ${euros(p.tva)} de TVA à ${p.taux.toLocaleString("fr-FR")} %` })] : [el("span", { textContent: "Écrivez un prix." })]);
      return;
    }
    /* Une face neuve à chaque fois : carte.js retient ce que chaque face affiche */
    const face = el("div", { classe: "recto", id: "apercu-carte" });
    $("apercu-carte").replaceWith(face);
    if (table === "jeux") {
      Grimoire.page(face, () => ({ rang: tr("Règle du jeu"), signe: dessin(v.icone), titre: dire("titre") || "Nom du jeu", lignes: dire("regles").length ? dire("regles") : ["Écrivez une règle."],
        pied: tr(v.joueurs_max === 2 ? "À deux" : v.joueurs_min === v.joueurs_max ? "À {max}" : "De {min} à {max} personnes", { min: v.joueurs_min, max: v.joueurs_max }) }));
    } else if (table === "cartes") {
      Grimoire.recto(face, { texte: dire("texte") || "Écrivez la carte.", niveau: v.niveau, type: v.type, sens: v.sens_ou_zone, duree: v.duree_sec || 0 });
      const suggestion = dire("suggestion_boutique");
      if (suggestion) $("apercu-prix").replaceChildren(el("span", { textContent: `Sous la carte : ${suggestion}` }));
    }
  }

  $("editeur-champs").addEventListener("input", (e) => {
    const champ = e.target.closest("[data-champ]");
    champ?.querySelector(".erreur")?.replaceChildren();
    e.target.removeAttribute("aria-invalid");
    if ($("e-relue") && ["e-texte", "e-suggestion_boutique"].includes(e.target.id)) $("e-relue").checked = false;
    accorder();
  });

  async function traduire() {
    const v = lireEditeur(), textes = {};
    for (const nom of TRADUITS[courant.table]) {
      if (Array.isArray(v[nom])) v[nom].slice(0, 4).forEach((t, i) => { textes[`${nom}_${i}`] = t; });
      else if (v[nom].trim()) textes[nom] = v[nom];
    }
    const b = $("btn-traduire"), pour = courant;
    if (!Object.keys(textes).length) { $("editeur-erreur").textContent = "Écrivez d'abord le texte français."; return; }
    b.disabled = true;
    b.textContent = "Traduction en cours…";
    $("editeur-erreur").textContent = "";
    const data = await requete("/api/admin/traduire", { textes }, "POST");
    if (pour !== courant || data.ferme) return;
    b.disabled = false;
    b.textContent = "Proposer la traduction";
    if (data.error) { $("editeur-erreur").textContent = data.error; return; }
    for (const langue of ["en", "es"]) for (const nom of TRADUITS[courant.table]) {
      const c = $(`e-${traduit(nom, `_${langue}`)}`);
      const propose = Array.isArray(v[nom]) ? v[nom].map((_, i) => data[langue][`${nom}_${i}`]).filter(Boolean).join("\n") : data[langue][nom];
      if (!propose) continue;
      c.value = propose;
      c.dispatchEvent(new Event("input", { bubbles: true }));
    }
    b.nextSibling.textContent = `Traduction proposée.${$("e-relue") ? " Relisez-la, puis cochez « Traductions relues »." : " Relisez-la avant d'enregistrer."}`;
  }

  async function fermerEditeur() {
    if (JSON.stringify(lireEditeur()) !== origine && !await confirmer("Fermer sans enregistrer ?", "Fermer", "Ce que vous venez d'écrire sera perdu.")) return;
    courant = null;
    editeur.close();
  }
  $("editeur-fermer").addEventListener("click", fermerEditeur);
  editeur.addEventListener("cancel", (e) => { e.preventDefault(); fermerEditeur(); });

  $("editeur-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = lireEditeur(), { table, id, revision } = courant, b = $("editeur-enregistrer");
    if (envois) return;
    b.disabled = true;
    const data = await envoyer({ action: "enregistrer", table, id, revision, valeurs: valeursDe(v), ...table === "cartes" && { relue: v.relue === true } }, `« ${v.titre || v.libelle || (id ? `Carte ${id}` : "Nouvelle carte")} » : enregistré. La borne suit en 30 secondes au plus.`);
    b.disabled = false;
    if (data.ferme) { editeur.close(); return; }
    if (!data.error) { courant = null; editeur.close(); return; }
    $("editeur-erreur").textContent = data.error;
    editeur.querySelectorAll("[data-champ]").forEach((c) => {
      const message = data.erreurs?.[c.dataset.champ] || "", controle = c.querySelector("input, textarea, select");
      c.querySelector(".erreur").textContent = message;
      if (message) controle.setAttribute("aria-invalid", "true"); else controle.removeAttribute("aria-invalid");
    });
    editeur.querySelector('[aria-invalid="true"]')?.focus();
  });
})();
