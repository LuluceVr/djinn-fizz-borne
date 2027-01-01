import { randomInt } from "node:crypto";
import { jeuxPayes } from "../lib/acces.mjs";
import { boutique, publier } from "../lib/cartes.mjs";
import { cartesBorne, enGroupe } from "../lib/catalogue.mjs";
import { verifier } from "../lib/jetons.mjs";

const CRITERES = { niveau: "niveau", type: "type", sens: "sens_ou_zone" };
const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });

/* Une seule carte par demande. À chaque tirage : signature, échéance, formule connue, et jeu ouvert par cette formule.
   Un jeu offert se tire sans jeton. « oubliees » : la pile était finie, ces cartes y retournent. */
export default async (req) => {
  const demande = await req.json().catch(() => null);
  try {
    const donnees = await boutique();
    const acces = verifier(demande?.jeton, "u");
    const offert = donnees.jeux.find((j) => j.id === demande?.jeu && j.actif && j.gratuit);
    const jeu = offert || (acces && jeuxPayes(acces, donnees).find((j) => j.id === demande.jeu));
    if (!jeu) return repondre({ error: "Cet accès n'ouvre pas ce jeu, ou il est terminé." }, 403);
    if (enGroupe(jeu)) return repondre({ error: "Ce jeu se distribue sur les téléphones." }, 400);

    const criteres = Object.entries(CRITERES).filter(([nom]) => typeof demande.criteres?.[nom] === "string");
    const pile = cartesBorne(donnees.cartes, jeu).filter((c) => criteres.every(([nom, colonne]) => c[colonne] === demande.criteres[nom]));
    if (!pile.length) return repondre({ carte: null, oubliees: [] });
    const deja = new Set(Array.isArray(demande.deja) ? demande.deja.filter(Number.isInteger).slice(0, 1000) : []);
    const neuves = pile.filter((c) => !deja.has(c.id));
    const autres = pile.filter((c) => c.id !== demande.derniere);
    const pioche = neuves.length ? neuves : autres.length ? autres : pile;
    return repondre({ carte: publier(pioche[randomInt(pioche.length)]), oubliees: neuves.length ? [] : pile.map((c) => c.id) });
  } catch (err) {
    console.error("Tirage impossible :", err.message);
    return repondre({ error: "Le tirage est momentanément impossible." }, 503);
  }
};

export const config = {
  path: "/api/tirage",
  method: "POST",
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
