import { randomInt } from "node:crypto";
import { droits, jeuxPayes } from "../lib/acces.mjs";
import { boutique } from "../lib/cartes.mjs";
import { cartesAppoint, cartesGroupe, enGroupe, option } from "../lib/catalogue.mjs";
import { signerJusque, verifier } from "../lib/jetons.mjs";

function melanger(liste) {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/* Cartes de groupe jamais vues d'abord, puis questions à deux qui s'y prêtent, puis cartes déjà vues.
   Aucune carte n'est distribuée deux fois tant qu'il en reste une autre. */
export function distribuer(cartes, jeu, joueurs, deja) {
  const vues = new Set(deja), parMain = option(jeu, "cartes_par_main");
  const lots = [cartesGroupe(cartes, jeu), cartesAppoint(cartes, jeu)].map(melanger);
  const ordre = [...lots.flatMap((l) => l.filter((c) => !vues.has(c.id))), ...lots.flatMap((l) => l.filter((c) => vues.has(c.id)))];
  if (ordre.length < parMain) return null; /* pas de quoi remplir une seule main sans doublon */
  const retenues = [];
  while (retenues.length < joueurs * parMain) retenues.push(...ordre.slice(0, joueurs * parMain - retenues.length));
  /* Triées par type puis servies à la main la moins fournie : chacune mêle Actions et Vérités, sans jamais de doublon */
  const mains = Array.from({ length: joueurs }, () => []);
  for (const c of retenues.sort((a, b) => a.type.localeCompare(b.type))) {
    const libres = mains.filter((m) => !m.includes(c));
    libres.reduce((a, b) => (b.length < a.length ? b : a)).push(c);
  }
  return mains.map(melanger);
}

/* Donne une main signée par joueur. Les textes restent ici : la borne ne reçoit que des numéros de cartes. */
export default async (req) => {
  const demande = await req.json().catch(() => null);
  /* « u » : la borne déverrouillée ; « d » : un téléphone qui a le jeu complet, pour rejouer chez soi */
  const acces = verifier(demande?.jeton, "ud");
  if (!acces) return Response.json({ error: "L'accès aux jeux n'est pas ouvert, ou il est terminé." }, { status: 403 });
  const { joueurs } = demande;
  const deja = Array.isArray(demande.deja) ? demande.deja.filter(Number.isInteger).slice(0, 500) : [];

  try {
    const donnees = await boutique();
    const soirees = jeuxPayes(acces, donnees).filter(enGroupe);
    const jeu = demande.jeu === undefined ? soirees[0] : soirees.find((j) => j.id === demande.jeu);
    if (!jeu) return Response.json({ error: "Cet accès n'ouvre pas ce jeu." }, { status: 403 });
    if (!Number.isInteger(joueurs) || joueurs < jeu.joueurs_min || joueurs > jeu.joueurs_max) return Response.json({ error: `De ${jeu.joueurs_min} à ${jeu.joueurs_max} joueurs.` }, { status: 400 });
    const mains = distribuer(donnees.cartes, jeu, joueurs, deja);
    if (!mains) throw new Error(`trop peu de cartes dans le paquet « ${jeu.paquet} »`);
    /* Une main s'éteint avec l'accès payé, qu'elle vienne de la borne ou d'un téléphone : distribuer ne prolonge rien */
    const { fin, formule } = droits(acces);
    return Response.json({
      mains: mains.map((main) => signerJusque("s", fin, `${formule}_${jeu.id}_${main.map((c) => c.id).join("-")}`)),
      distribuees: [...new Set([...deja, ...mains.flat().map((c) => c.id)])]
    });
  } catch (err) {
    console.error("Distribution impossible :", err.message);
    return Response.json({ error: "Distribution momentanément impossible." }, { status: 503 });
  }
};

export const config = { path: "/api/soiree", method: "POST" };
