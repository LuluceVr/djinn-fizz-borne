import { cleDatee, clesPerimees, magasin } from "./temporaire.mjs";

/* Segmind en deux temps : la demande part tout de suite, puis la borne vient aux nouvelles. Après une longue
   pause, le modèle met parfois plus d'une minute à démarrer, au-delà de ce qu'une fonction peut attendre.
   Segmind garde ses résultats plusieurs jours : chacun est effacé chez lui dès qu'il est récupéré. */
const API = "https://api.segmind.com/v2";
const EN_COURS = "segmind-a-effacer";
const ABANDON_MINUTES = 15;

export const NUMERO = /^[0-9a-f]{32}$/;

function appeler(chemin, options = {}) {
  return fetch(API + chemin, {
    ...options,
    headers: { "x-api-key": process.env.SEGMIND_API_KEY, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(25_000)
  });
}

export async function demander(visage, affiche) {
  const res = await appeler("/faceswap-v4", {
    method: "POST",
    body: JSON.stringify({
      source_image: visage,
      target_image: affiche,
      model_type: "speed",
      swap_type: "head",
      style_type: "normal",
      image_format: "jpeg",
      image_quality: 90,
      hardware: "fast"
    })
  });
  if (!res.ok) throw new Error(`Segmind ${res.status} : ${(await res.text()).slice(0, 300)}`);
  const { request_id: numero } = await res.json();
  if (!NUMERO.test(numero || "")) throw new Error("Segmind n'a pas donné de numéro de demande");

  /* Client parti avant la fin : le ménage effacera quand même son affiche chez Segmind. */
  await magasin(EN_COURS).set(cleDatee(ABANDON_MINUTES, numero), "1")
    .catch((err) => console.error("Suivi d'effacement impossible :", err.message));
  return numero;
}

/* { etat: "attente" | "echec" } ou { etat: "prete", image } */
export async function suivre(numero) {
  const suivi = await appeler(`/requests/${numero}/status`);
  const { status } = await suivi.json().catch(() => ({}));
  if (status === "FAILED" || suivi.status === 404 || suivi.status === 422) return { etat: "echec" };
  if (status !== "COMPLETED") return { etat: "attente" };

  const resultat = await appeler(`/requests/${numero}`);
  const { output } = await resultat.json();
  if (new URL(output).hostname !== "images.segmind.com") throw new Error("Adresse de résultat inattendue");
  const fichier = await fetch(output, { signal: AbortSignal.timeout(25_000) });
  if (!fichier.ok) throw new Error(`Résultat Segmind ${fichier.status}`);
  return { etat: "prete", image: Buffer.from(await fichier.arrayBuffer()) };
}

/* Vrai quand il ne reste rien chez Segmind (404 : déjà effacé). */
export async function oublier(numero) {
  const res = await appeler(`/requests/${numero}/data`, { method: "DELETE" });
  return res.ok || res.status === 404;
}

export async function oublierAbandonnees() {
  const cles = await clesPerimees(EN_COURS);
  const faits = await Promise.all(cles.map(async (cle) => {
    const efface = await oublier(cle.split("-")[1]).catch(() => false);
    if (efface) await magasin(EN_COURS).delete(cle);
    return efface; /* sinon, nouvel essai au prochain passage */
  }));
  return faits.filter(Boolean).length;
}
