/* Soirée à plusieurs, sur l'écran maître : la borne, ou à la maison le téléphone qui a distribué les mains. Les téléphones des
   joueurs ne lui parlent pas : le joueur annonce son défi à voix haute, puis le groupe vote ici. L'écran ne connaît donc ni
   le texte ni le numéro des cartes. « table » est un objet simple, gardé tel quel dans la mémoire du téléphone hôte. */
const Soiree = (() => {
  "use strict";
  const VOTES = [[1, "Défi relevé", "+1 pt"], [2, "Coup de cœur", "+2 pts"], [0, "Esquivé", "0 pt"]];
  const REBOND_MS = 600; /* un second toucher ne note pas aussi le joueur suivant */

  /* ================= LA PARTIE ================= */
  const reste = (table, i) => table.joueurs[i].present && table.joueurs[i].joues < table.tours;
  const aJouer = (table) => table.joueurs.some((_, i) => reste(table, i));
  /* Le suivant autour de la table, à partir de « depuis » compris. Plus personne : la partie est finie. */
  function donnerLaMain(table, depuis) {
    const n = table.joueurs.length, rangs = Array.from({ length: n }, (_, k) => (depuis + k) % n);
    const suivant = rangs.find((i) => reste(table, i));
    if (suivant !== undefined) table.actif = suivant;
    table.finie = suivant === undefined && table.joueurs.some((j) => j.joues);
  }
  const auHasard = (table) => donnerLaMain(table, Math.floor(Math.random() * table.joueurs.length));

  function nouvelle(noms, tours) {
    return { joueurs: noms.map((nom) => ({ nom: nom.trim(), present: false, points: 0, joues: 0 })), tours, actif: 0, finie: false, votes: [] };
  }
  /* Main scannée, ou joueur passé : ses points restent. Un retardataire entre dans la ronde. */
  function presence(table, i, oui) {
    table.joueurs[i].present = oui;
    if (!table.votes.length) auHasard(table); /* le sort désigne qui commence, parmi les mains scannées */
    else if (!table.finie || oui) donnerLaMain(table, table.actif);
  }
  function voter(table, points) {
    const joueur = table.joueurs[table.actif];
    table.votes.push([table.actif, points]);
    joueur.points += points;
    joueur.joues++;
    donnerLaMain(table, table.actif + 1);
  }
  function annuler(table) {
    const [i, points] = table.votes.pop();
    table.joueurs[i].points -= points;
    table.joueurs[i].joues--;
    table.actif = i;
    table.finie = false;
  }
  /* Tours et scores seulement : les mains, les prénoms et l'accès payé ne bougent pas */
  function recommencer(table) {
    for (const j of table.joueurs) Object.assign(j, { points: 0, joues: 0 });
    table.votes = [];
    auHasard(table);
  }
  /* Joueurs présents, du premier au dernier. À égalité de points, même place : 1, 1, 3. */
  function classement(table) {
    const liste = table.joueurs.map((j, i) => ({ ...j, i })).filter((j) => j.present || j.joues).sort((a, b) => b.points - a.points);
    return liste.map((j) => ({ ...j, place: 1 + liste.filter((autre) => autre.points > j.points).length }));
  }

  /* ================= L'ÉCRAN ================= */
  const noeud = (balise, classe = "") => Object.assign(document.createElement(balise), { className: classe });
  const nomDe = (j, i) => () => j.nom || tr("N° {n}", { n: i + 1 });
  const ecrirePoints = (e, n) => ecrire(e, n > 1 ? "{n} pts" : "{n} pt", { n });
  let dernierVote = 0;

  /* « apres » reçoit ce qui vient de se passer (vote, podium, rejouer…) et repeint. « montrerQr », « changer » : propres à chaque écran.
     « classes » : boutons de la page, principal puis secondaire. */
  function peindre(racine, table, { apres, montrerQr, changer, classes: [principal, simple] }) {
    const bouton = (texte, action, classe = simple, valeurs) => {
      const b = ecrire(Object.assign(noeud("button", classe), { type: "button" }), texte, valeurs);
      b.addEventListener("click", action);
      return b;
    };
    const rangee = (...boutons) => { const d = noeud("div", "tablee-boutons"); d.append(...boutons); return d; };
    const agir = (action, evenement) => () => { action(table); apres(evenement); };
    racine.classList.add("tablee");

    if (table.finie) {
      const liste = classement(table), gagnants = liste.filter((j) => j.place === 1), podium = noeud("ol", "podium"), suite = noeud("ol", "tableau");
      const titre = gagnants.length > 1 ? ecrire(noeud("h2", "tablee-titre"), "Égalité au sommet !")
        : ecrire(noeud("h2", "tablee-titre"), "{nom} remporte la soirée !", { nom: nomDe(gagnants[0], gagnants[0].i) });
      const ligne = (j) => {
        const li = noeud("li"), points = ecrirePoints(noeud("b"), j.points);
        li.dataset.place = j.place;
        li.append(Object.assign(noeud("i"), { textContent: j.place }), ecrire(noeud("strong"), "{nom}", { nom: nomDe(j, j.i) }), points);
        return li;
      };
      podium.append(...liste.slice(0, 3).map(ligne));
      suite.append(...liste.slice(3).map(ligne));
      racine.replaceChildren(titre, podium, ...liste.length > 3 ? [suite] : [],
        rangee(...aJouer(table) ? [bouton("Reprendre la partie", agir((t) => { donnerLaMain(t, t.actif); }, "reprise"))] : [],
          bouton("Changer les joueurs", changer), bouton("Nouvelle partie", agir(recommencer, "rejouer"), principal)),
        ecrire(noeud("p", "tablee-note"), "Nouvelle partie : chacun garde ses cartes. Main vide ? Touchez « Reprendre toutes mes cartes » sur le téléphone."));
      return;
    }

    const tableau = noeud("div", "tableau"), enJeu = aJouer(table), actif = table.joueurs[table.actif];
    tableau.append(...table.joueurs.map((j, i) => {
      const b = noeud("button", `place${enJeu && i === table.actif ? " actuel" : ""}${j.present ? "" : " absent"}`);
      b.type = "button";
      b.title = tr("Afficher de nouveau son QR code");
      b.append(ecrire(noeud("strong"), "{nom}", { nom: nomDe(j, i) }), ecrirePoints(noeud("b"), j.points),
        ecrire(noeud("small"), j.present ? "{n} / {total} cartes" : "sans téléphone", { n: j.joues, total: table.tours }));
      b.addEventListener("click", () => montrerQr(i));
      return b;
    }));
    if (!enJeu) {
      racine.replaceChildren(ecrire(noeud("h2", "tablee-titre"), "Personne n'a encore sa main"),
        ecrire(noeud("p", "tablee-consigne"), "Touchez un prénom pour afficher son QR code."), tableau, rangee(bouton("Changer les joueurs", changer)));
      return;
    }
    const votes = noeud("div", "votes");
    votes.append(...VOTES.map(([points, texte, gain]) => {
      const b = noeud("button", "vote");
      b.type = "button";
      b.dataset.points = points;
      b.append(ecrire(noeud("strong"), texte), ecrire(noeud("b"), gain));
      b.addEventListener("click", () => {
        if (Date.now() - dernierVote < REBOND_MS) return;
        dernierVote = Date.now();
        voter(table, points);
        apres(table.finie ? "podium" : ["refus", "reussi", "coeur"][points]);
      });
      return b;
    }));
    const annonce = noeud("div", "tablee-annonce");
    annonce.setAttribute("aria-live", "polite");
    annonce.append(ecrire(noeud("p", "tablee-tour"), "Tour {n} sur {total}", { n: actif.joues + 1, total: table.tours }),
      ecrire(noeud("h2", "tablee-titre"), "À {nom} de jouer", { nom: nomDe(actif, table.actif) }),
      ecrire(noeud("p", "tablee-consigne"), "Choisis une carte secrète sur ton téléphone et annonce ton défi au groupe."));
    racine.replaceChildren(annonce, ecrire(noeud("p", "tablee-note"), "Défi terminé ? Au groupe de voter. Esquivé : la carte se défausse sur le téléphone, et c'est au suivant."),
      votes, tableau,
      rangee(...table.votes.length ? [bouton("Annuler le dernier vote", agir(annuler, "correction"))] : [],
        bouton("Terminer la partie", () => { if (!table.votes.length) return changer(); table.finie = true; apres("podium"); })));
  }

  return { nouvelle, presence, voter, annuler, recommencer, classement, peindre };
})();
