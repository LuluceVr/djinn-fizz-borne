/* Carte « Grimoire céleste » et sablier, communs à la borne et au téléphone (styles : carte.css). */
const Grimoire = (() => {
  "use strict";
  const SENS = { Toucher: "Toucher", Ouie: "Ouïe", Vue: "Vue", Odorat: "Odorat", Gout: "Goût" };
  const TYPES = { Verite: "Vérité", Action: "Action" };
  const element = (balise, classe, texte = "", valeurs) => ecrire(Object.assign(document.createElement(balise), { className: classe }), texte, valeurs);

  /* Échéance affichée, telle que le serveur l'a signée dans le jeton : « samedi 18:40 ». Lecture seule : la modifier ici ne prolonge rien. */
  const echeance = (jeton) => parseInt(jeton.split(".")[1], 36) * 1000;

  /* « niveau-tendre », « sens-toucher »… : dessins de images/grimoire.svg, à la couleur du texte */
  function icone(nom) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", "0 0 64 64");
    use.setAttribute("href", `/images/grimoire.svg#${nom}`);
    svg.append(use);
    return svg;
  }

  /* Aucune barre de défilement sur une carte : un texte trop long se resserre. À appeler une fois la face visible. */
  function ajuster(face) {
    let t = 1;
    face.style.removeProperty("--t");
    while (t > 0.56 && face.scrollHeight > face.clientHeight + 1) face.style.setProperty("--t", (t -= 0.04).toFixed(2));
  }

  /* Carte sans tirage : règles d'un jeu, horoscope. « contenu » est relu à chaque changement de langue :
     { rang, signe (élément ou caractère), titre, texte ou lignes, pied, attente }, déjà dans la langue de l'écran. */
  const pages = new WeakMap();
  function page(face, contenu) {
    pages.set(face, contenu);
    const { rang, signe, titre, texte = "", lignes = [], pied = "", attente = false } = contenu();
    const ecrit = (balise, classe, t) => Object.assign(document.createElement(balise), { className: classe, textContent: typo(t).replace(/-(?=\p{L})/gu, "-\u2060") }); /* « défaussez-la » reste sur une ligne */
    const medaillon = element("div", "recto-medaillon");
    medaillon.setAttribute("aria-hidden", "true");
    medaillon.append(signe);
    const corps = lignes.length ? document.createElement("ol") : ecrit("p", "", texte);
    corps.className = "page-corps";
    corps.append(...lignes.map((l) => ecrit("li", "", l)));
    face.classList.add("page");
    face.classList.toggle("attente", attente);
    face.replaceChildren(ecrit("p", "recto-rang", rang), medaillon, ecrit("h2", "page-titre", titre), corps);
    if (pied) face.append(ecrit("p", "recto-duree", pied));
    ajuster(face);
  }

  const affichees = new WeakMap(); /* carte montrée par chaque face, pour la réécrire dans une autre langue */
  function recto(face, carte, titre = "") {
    affichees.set(face, [carte, titre]);
    const { texte } = Langue.carte(carte), { length } = texte;
    face.dataset.niveau = carte.niveau;
    face.dataset.longueur = length <= 80 ? "court" : length <= 120 ? "moyen" : "long";
    face.toggleAttribute("data-pied", carte.duree > 0); /* place du sablier sur téléphone */
    const rang = element("p", "recto-rang");
    rang.append(element("span", "", carte.niveau), element("span", "", titre || TYPES[carte.type]));
    const medaillon = element("div", "recto-medaillon");
    medaillon.append(icone(`sens-${carte.sens.toLowerCase()}`));
    face.replaceChildren(rang, medaillon, element("p", "recto-sens", SENS[carte.sens] || carte.sens),
      element("p", "recto-texte", "{texte}", { texte }));
    if (carte.duree) face.append(element("p", "recto-duree", "{n} secondes", { n: carte.duree }));
    ajuster(face);
  }
  Langue.surChangement(() => document.querySelectorAll(".recto").forEach((face) => {
    if (face.firstChild && pages.has(face)) return page(face, pages.get(face));
    if (!face.firstChild || !affichees.has(face)) return;
    const pied = face.hasAttribute("data-pied");
    recto(face, ...affichees.get(face));
    face.toggleAttribute("data-pied", pied);
    ajuster(face);
  }));

  /* ================= SABLIER ================= */
  const VERRE = "M19 14H61C61 40 43 49 43 60C43 71 61 80 61 106H19C19 80 37 71 37 60C37 49 19 40 19 14Z";
  const DESSIN = `<svg viewBox="0 0 80 120" aria-hidden="true"><defs>
    <clipPath id="sablier-haut"><path d="M20 15H60C60 40 42 49 42 60H38C38 49 20 40 20 15Z"/></clipPath>
    <clipPath id="sablier-bas"><path d="M20 105H60C60 80 42 71 42 60H38C38 71 20 80 20 105Z"/></clipPath></defs>
    <g clip-path="url(#sablier-haut)"><rect class="sable haut" x="18" y="15" width="44" height="46"/></g>
    <g clip-path="url(#sablier-bas)"><path class="filet" d="M40 54V106"/><rect class="sable bas" x="18" y="60" width="44" height="46"/></g>
    <path class="verre" d="${VERRE}"/><path class="metal" d="M12 6a3 3 0 0 1 3-3h50a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3ZM12 109a3 3 0 0 1 3-3h50a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3ZM14 14h2.500v92H14ZM63.500 14H66v92h-2.500Z"/></svg>`;

  /* Le temps vient de l'horloge, pas de l'animation : un écran qui ralentit n'allonge pas la durée.
     Un bip par seconde, puis de plus en plus rapprochés sur la fin (« tic » reçoit la tension, de 0 à 1). */
  const FINALE_S = 8, BIP_MIN_MS = 120;
  const finale = (duree) => Math.min(FINALE_S, Math.round(duree * 0.4)) * 1000; /* secondes pleines : le rythme ne boite pas ; 40 % au plus pour une carte courte */

  function sablier(bouton, { depart = () => {}, tic = () => {}, gong = () => {} } = {}) {
    let duree = 0, battement = null;
    const chiffres = element("strong", ""), consigne = element("small", ""), textes = element("span", "");
    textes.append(chiffres, consigne);
    bouton.innerHTML = DESSIN;
    bouton.append(textes);

    function poser(etat, grand, petit) {
      bouton.dataset.etat = etat;
      bouton.classList.remove("presse", "bat");
      ecrire(chiffres, grand);
      ecrire(consigne, petit);
    }
    function arreter() {
      clearTimeout(battement);
      battement = null;
    }
    bouton.addEventListener("click", () => {
      if (battement || !duree) return;
      const fin = Date.now() + duree * 1000, derniers = finale(duree);
      const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let affiche = duree, bipA = fin - (duree - 1) * 1000;
      bouton.style.setProperty("--duree", `${duree}s`);
      bouton.style.setProperty("--pas", calme ? 6 : duree * 6);
      poser("coule", "", duree > 1 ? "secondes" : "seconde");
      ecrire(chiffres, "{n}", { n: () => affiche }); /* relu si la langue change en cours de route */
      depart();
      const battre = () => {
        const maintenant = Date.now(), reste = fin - maintenant;
        if (reste <= 0) {
          arreter();
          poser("fini", "Gong !", "Toucher pour recommencer");
          return gong();
        }
        const secondes = Math.ceil(reste / 1000);
        if (secondes !== affiche) {
          affiche = secondes;
          chiffres.textContent = affiche;
          if (secondes === 1) ecrire(consigne, "seconde");
        }
        if (maintenant >= bipA) {
          const tension = Math.max(0, 1 - reste / derniers);
          if (tension) {
            bouton.classList.add("presse");
            bouton.classList.remove("bat");
            void bouton.offsetWidth; /* relance le battement du chiffre */
            bouton.classList.add("bat");
          }
          tic(tension);
          /* Avant la finale : pile au changement de seconde, sans dépasser le début de l'accélération */
          bipA = tension ? maintenant + 1000 - (1000 - BIP_MIN_MS) * tension : Math.min(fin - (secondes - 1) * 1000, Math.max(fin - derniers, maintenant + 500));
        }
        battement = setTimeout(battre, Math.max(8, Math.min(reste - (secondes - 1) * 1000, bipA - maintenant)) + 1);
      };
      battement = setTimeout(battre, 8);
    });
    return {
      arreter,
      preparer(secondes) { /* 0 : carte sans durée, pas de sablier */
        arreter();
        duree = secondes;
        bouton.classList.toggle("hidden", !duree);
        poser("pret", `${duree}\u202fs`, "Toucher pour lancer");
      }
    };
  }

  return { recto, page, ajuster, icone, sablier, echeance };
})();
