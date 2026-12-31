/* Téléphone de l'équipe : relève les montants envoyés par la borne et les ouvre dans l'application SumUp.
   Le paiement lui-même est vérifié par la borne auprès de SumUp, jamais ici. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const CLE = "djinn_caisse";
  const INTERVALLE_MS = 4000;
  const euros = (n) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

  let jeton = null;
  try { jeton = localStorage.getItem(CLE); } catch { /* stockage bloqué : à ressaisir à chaque visite */ }
  let connues = new Set();
  let affichage = "";
  let minuterie = null;
  let releve = 0; /* une réponse en retard ne remplace pas une plus récente */
  let panne = false;

  function retenir(valeur) {
    jeton = valeur;
    try { valeur ? localStorage.setItem(CLE, valeur) : localStorage.removeItem(CLE); } catch { /* stockage bloqué */ }
  }
  function aviser(texte) {
    $("avis").textContent = texte;
    $("avis").classList.toggle("hidden", !texte);
  }

  /* L'écran ne s'éteint pas : une page en veille ne reçoit rien */
  let veille = null;
  async function resterAllume() {
    if (!jeton || document.hidden || (veille && !veille.released)) return;
    try { veille = await navigator.wakeLock.request("screen"); } catch { /* non proposé, ou batterie faible */ }
  }

  function montrer() {
    document.querySelectorAll("[data-vue]").forEach((v) => v.classList.toggle("hidden", v.dataset.vue !== (jeton ? "caisse" : "porte")));
    $("btn-quitter").classList.toggle("hidden", !jeton);
    if (jeton) { relever(); resterAllume(); }
  }

  function peindre(demandes) {
    $("vide").classList.toggle("hidden", demandes.length > 0);
    const nouvelles = demandes.some((d) => !connues.has(d.id));
    connues = new Set(demandes.map((d) => d.id));
    const empreinte = JSON.stringify(demandes);
    if (empreinte === affichage) return; /* un bouton ne change pas sous le doigt */
    affichage = empreinte;
    $("demandes").replaceChildren(...demandes.map((d) => {
      const bloc = document.createElement("article");
      bloc.className = "demande";
      const titre = document.createElement("p"), prix = document.createElement("strong");
      titre.textContent = `Borne Djinn Fizz · demande n° ${d.numero}`;
      prix.textContent = euros(d.prix);
      bloc.append(titre, prix);
      if (d.lien) {
        if (d.etat === "refuse") {
          const refus = document.createElement("p");
          refus.textContent = "Le dernier paiement n'est pas passé.";
          bloc.append(refus);
        }
        const lien = document.createElement("a");
        lien.className = "btn";
        lien.href = d.lien;
        lien.textContent = `${d.etat === "refuse" ? "Réessayer" : "Encaisser"} ${euros(d.prix)} avec SumUp`;
        lien.addEventListener("click", verifierOuverture);
        bloc.append(lien);
      } else {
        const fin = document.createElement("p");
        fin.textContent = d.etat === "paye" ? "Payé : la borne s'ouvre." : "Trop d'essais : demandez un nouvel envoi depuis la borne.";
        bloc.append(fin);
      }
      return bloc;
    }));
    if (nouvelles) {
      aviser("");
      Sons.jouer("tintement");
      navigator.vibrate?.(200);
    }
  }

  function verifierOuverture() {
    aviser("");
    setTimeout(() => {
      if (!document.hidden && document.hasFocus()) aviser("L'application SumUp ne s'est pas ouverte ? Vérifiez qu'elle est installée sur ce téléphone et connectée au compte de la boutique.");
    }, 4000);
  }

  async function relever() {
    clearTimeout(minuterie);
    if (!jeton || document.hidden) return;
    const r = ++releve;
    try {
      const res = await fetch("/api/comptoir/demandes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jeton }) });
      if (r !== releve) return;
      if (res.status === 403) {
        retenir(null);
        $("erreur").textContent = "Ce téléphone n'est plus connecté. Saisissez le code caisse.";
        return montrer();
      }
      if (!res.ok) throw new Error(`statut ${res.status}`);
      const { demandes } = await res.json();
      if (r !== releve) return;
      if (panne) aviser("");
      panne = false;
      peindre(demandes);
    } catch (err) {
      if (r !== releve) return;
      console.warn("Relevé :", err.message);
      panne = true;
      aviser("La connexion ralentit : nouvel essai dans un instant.");
    }
    minuterie = setTimeout(relever, INTERVALLE_MS);
  }

  $("connexion").addEventListener("submit", async (e) => {
    e.preventDefault();
    const bouton = e.submitter || $("connexion").querySelector("button");
    bouton.disabled = true;
    $("erreur").textContent = "";
    try {
      const res = await fetch("/api/comptoir/connexion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: $("code").value }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        retenir(data.jeton);
        montrer();
      } else $("erreur").textContent = `${data.error || "Trop d'essais. Patientez une minute."}${data.restants > 0 ? ` Encore ${data.restants} essai${data.restants > 1 ? "s" : ""}.` : ""}`;
    } catch {
      $("erreur").textContent = "Connexion impossible. Réessayez.";
    } finally {
      $("code").value = "";
      bouton.disabled = false;
    }
  });
  $("btn-quitter").addEventListener("click", () => {
    releve++;
    clearTimeout(minuterie);
    retenir(null);
    veille?.release();
    peindre([]);
    aviser("");
    montrer();
  });
  document.addEventListener("pointerdown", () => Sons.activer(true), { once: true });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { relever(); resterAllume(); } });

  /* Retour de l'application SumUp */
  const retour = new URLSearchParams(location.search).get("smp-status");
  if (retour) {
    history.replaceState(null, "", location.pathname);
    aviser(retour === "success"
      ? "SumUp annonce un paiement accepté. La borne vérifie et s'ouvre toute seule. Si elle reste fermée, contrôlez le paiement dans SumUp, puis utilisez « Réglé en caisse »."
      : retour === "invalidstate"
        ? "L'application SumUp n'était pas prête. Ouvrez-la, vérifiez qu'elle est connectée, puis réessayez ici."
        : "Le paiement n'a pas abouti. Vous pouvez réessayer ci-dessous.");
  }
  montrer();
})();
