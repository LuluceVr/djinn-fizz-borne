import { randomInt } from "node:crypto";
import { boutique, cartesSoiree, cartesSoireeAppoint } from "../lib/cartes.mjs";
import { signer, verifier } from "../lib/jetons.mjs";

const PAR_MAIN = 5;
const HEURES = 24;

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
export function distribuer(cartes, joueurs, deja) {
  const vues = new Set(deja);
  const lots = [cartesSoiree(cartes), cartesSoireeAppoint(cartes)].map(melanger);
  const ordre = [...lots.flatMap((l) => l.filter((c) => !vues.has(c.id))), ...lots.flatMap((l) => l.filter((c) => vues.has(c.id)))];
  const retenues = [];
  while (retenues.length < joueurs * PAR_MAIN) retenues.push(...ordre.slice(0, joueurs * PAR_MAIN - retenues.length));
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
  if (!verifier(demande?.jeton, "u")) return Response.json({ error: "La borne n'est pas déverrouillée." }, { status: 403 });
  const { joueurs } = demande;
  if (!Number.isInteger(joueurs) || joueurs < 3 || joueurs > 6) return Response.json({ error: "De 3 à 6 joueurs." }, { status: 400 });
  const deja = Array.isArray(demande.deja) ? demande.deja.filter(Number.isInteger).slice(0, 500) : [];

  try {
    const mains = distribuer((await boutique()).cartes, joueurs, deja);
    return Response.json({
      mains: mains.map((main) => signer("s", HEURES, main.map((c) => c.id).join("-"))),
      distribuees: [...new Set([...deja, ...mains.flat().map((c) => c.id)])]
    });
  } catch (err) {
    console.error("Distribution impossible :", err.message);
    return Response.json({ error: "Distribution momentanément impossible." }, { status: 503 });
  }
};

export const config = { path: "/api/soiree", method: "POST" };
