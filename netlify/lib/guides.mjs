/* Guides produits, dans une table partagée avec Personal Shopper. Leur vecteur de sens sert à la recherche de Personal Shopper :
   il est recalculé à chaque enregistrement, avec le même modèle et la même mise en forme que dans son administration. */
import { createHash } from "node:crypto";
import { supabase } from "./cartes.mjs";

const MODELE_VECTEUR = "text-embedding-3-small"; /* le même que Personal Shopper : en changer casserait sa recherche */
const VECTEUR_MAX = 8000;
const MAXIMUMS = { titre: 200, theme: 120, contenu: 12_000 }; /* ceux de Personal Shopper */

const ecrit = ({ titre, theme, contenu }) => `${titre}\n${theme || ""}\n${contenu}`;
/* La même empreinte est calculée par la base, dans djinn_enregistrer_guide */
export const empreinteGuide = (guide) => createHash("md5").update(ecrit(guide)).digest("hex");

export async function lireGuides() {
  const lignes = await supabase("guides_experts?select=id,titre,theme,contenu&order=id");
  return lignes.map((g) => ({ ...g, theme: g.theme || "", empreinte: empreinteGuide(g) }));
}

/* { valeurs, erreurs }, chaque erreur au nom du champ de la page : « guide-5-titre » */
export function controlerGuide(recu) {
  const valeurs = {}, erreurs = {};
  for (const [champ, max] of Object.entries(MAXIMUMS)) {
    const net = typeof recu?.[champ] === "string" ? recu[champ].replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").trim() : "";
    if (!net && champ !== "theme") erreurs[`guide-${recu?.id}-${champ}`] = "À remplir.";
    else if (net.length > max) erreurs[`guide-${recu?.id}-${champ}`] = `${max} caractères au plus (${net.length} actuellement).`;
    valeurs[champ] = net;
  }
  return { valeurs, erreurs };
}

async function vecteur(guide) {
  const res = await fetch("https://api.openai.com/v1/embeddings", {
    method: "POST",
    headers: { Authorization: `Bearer ${(process.env.OPENAI_API_KEY || "").trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: MODELE_VECTEUR, input: [ecrit(guide).slice(0, VECTEUR_MAX)] }),
    signal: AbortSignal.timeout(15_000)
  });
  if (!res.ok) throw new Error(`vecteur du guide, OpenAI, statut ${res.status}`);
  const { data } = await res.json();
  return data[0].embedding;
}

/* Écrit le guide, son vecteur et une copie de l'ancienne version, d'un seul coup. Faux si le guide a changé entre-temps, ici ou
   dans Personal Shopper. Sans vecteur, rien n'est écrit : le guide deviendrait introuvable là-bas. */
export async function enregistrerGuide(id, attendue, valeurs) {
  const lignes = await supabase("rpc/djinn_enregistrer_guide", {
    method: "POST", delai: 8000, headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ guide: id, attendue, nouveau_titre: valeurs.titre, nouveau_theme: valeurs.theme, nouveau_contenu: valeurs.contenu, vecteur: JSON.stringify(await vecteur(valeurs)) })
  });
  return lignes.length > 0;
}
