import { magasin } from "./temporaire.mjs";
import { traduireCarte } from "./traductions.mjs";

/* Les tables Supabase de la boutique, gardées 5 min en mémoire. Chaque lecture réussie laisse une copie
   chez Netlify : si Supabase est injoignable, la borne joue avec cette copie, toujours récente. */
const FRAICHEUR_MS = 5 * 60 * 1000;
const NOUVEL_ESSAI_MS = 30 * 1000;
const copie = () => magasin("copie-supabase");

let memoire = null;
let lecture = null;

async function table(nom, colonnes = "*") {
  const cle = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const base = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const res = await fetch(`${base}/rest/v1/${nom}?select=${colonnes}&order=id`, {
    headers: { apikey: cle, Authorization: `Bearer ${cle}` },
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) throw new Error(`Supabase, table ${nom} : statut ${res.status}`);
  const lignes = await res.json();
  if (!lignes.length) throw new Error(`Supabase, table ${nom} : vide ou inaccessible`);
  return lignes;
}

async function lire() {
  try {
    const [cartes, [reglages], guides] = await Promise.all([
      table("cartes_jeux"),
      table("config_djinn"),
      table("guides_experts", "id,titre,theme,contenu")
    ]);
    memoire = { donnees: { cartes, reglages, guides }, jusque: Date.now() + FRAICHEUR_MS };
    await copie().setJSON("derniere", memoire.donnees).catch((err) => console.warn("Copie de secours non enregistrée :", err.message));
  } catch (err) {
    const donnees = memoire?.donnees || await copie().get("derniere", { type: "json" }).catch(() => null);
    console.error(err.message, donnees ? "— la copie de secours est utilisée" : "— aucune copie de secours");
    if (!donnees) throw err;
    memoire = { donnees, jusque: Date.now() + NOUVEL_ESSAI_MS };
  }
  return memoire.donnees;
}

export function boutique() {
  if (memoire && Date.now() < memoire.jusque) return Promise.resolve(memoire.donnees);
  return (lecture ||= lire().finally(() => { lecture = null; }));
}

/* ================= QUI VOIT QUOI ================= */
/* Écran public : ni Audacieuses, ni ces deux Complices (main guidée, effeuillage). */
const TELEPHONE_SEUL = new Set([52, 55]);
/* Les poppers ont une contre-indication médicale : jamais sous forme de jeu. */
const jouable = (c) => !/poppers/i.test(`${c.texte} ${c.suggestion_boutique}`);
const pourGroupe = (c) => c.public_cible === "groupe";
/* Cartes à deux qui se jouent aussi en groupe : des questions qui ne supposent aucun partenaire. */
const A_DEUX = /partenaire|couple|à deux|ensemble|notre|rencontre|séparés|l'autre|chambre|petit-déjeuner|\blui\b|vos ébats|vous deviez/i;

export const cartesTelephone = (cartes) => cartes.filter((c) => jouable(c) && !pourGroupe(c));
export const cartesBorne = (cartes) => cartesTelephone(cartes).filter((c) => c.niveau !== "Audacieux" && !TELEPHONE_SEUL.has(c.id));
export const cartesSoiree = (cartes) => cartes.filter((c) => jouable(c) && pourGroupe(c));
export const cartesSoireeAppoint = (cartes) => cartesTelephone(cartes).filter((c) => c.type === "Verite" && !A_DEUX.test(c.texte));

/* Seules cartes remises sans paiement : une Action et une Vérité par sens, les plus tendres. */
export function vitrine(cartes) {
  const choisies = new Map();
  for (const c of cartesBorne(cartes).sort((a, b) => (b.niveau === "Tendre") - (a.niveau === "Tendre"))) {
    const cle = `${c.sens_ou_zone}-${c.type}`;
    if (!choisies.has(cle)) choisies.set(cle, c);
  }
  return [...choisies.values()];
}

/* Les trois langues partent ensemble : le client change de drapeau en pleine partie, même sans réseau */
export const publier = (c) => ({
  id: c.id, niveau: c.niveau, type: c.type, sens: c.sens_ou_zone, texte: c.texte, duree: c.duree_sec || 0,
  boutique: c.suggestion_boutique || "", langues: traduireCarte(c)
});
