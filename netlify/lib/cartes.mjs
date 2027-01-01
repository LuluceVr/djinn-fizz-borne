import { enVigueur } from "./reglages.mjs";
import { magasin } from "./temporaire.mjs";
import { traduireCarte } from "./traductions.mjs";

/* Les tables Supabase de la boutique, gardées 5 min en mémoire. Entre-temps, le numéro de version est relu toutes les
   5 secondes : Supabase l'augmente à chaque modification des réglages ou des cartes, et tout est alors rechargé.
   Chaque lecture réussie laisse une copie chez Netlify : si Supabase est injoignable, la borne joue avec elle. */
const FRAICHEUR_MS = 5 * 60 * 1000;
const NOUVEL_ESSAI_MS = 30 * 1000;
const VERIFICATION_MS = 5 * 1000;
const copie = () => magasin("copie-supabase");

let memoire = null; /* { donnees, jusque, verifie } ; les réglages y sont bruts, brouillon compris */
let lecture = null;

/* Appel à Supabase avec la clé du serveur, jamais envoyée au navigateur */
export async function supabase(chemin, { delai = 4000, ...options } = {}) {
  const cle = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const base = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const res = await fetch(`${base}/rest/v1/${chemin}`, {
    ...options,
    headers: { apikey: cle, Authorization: `Bearer ${cle}`, ...options.headers },
    signal: AbortSignal.timeout(delai)
  });
  if (!res.ok) throw new Error(`Supabase, table ${chemin.split("?")[0]} : statut ${res.status}`);
  return res.json();
}

async function table(nom, colonnes = "*") {
  const lignes = await supabase(`${nom}?select=${colonnes}&order=id`);
  if (!lignes.length) throw new Error(`Supabase, table ${nom} : vide ou inaccessible`);
  return lignes;
}

async function lire() {
  const maintenant = Date.now();
  try {
    /* Les réglages d'abord : une carte modifiée pendant la lecture porte alors une version plus récente, et sera relue */
    const [reglages] = await table("config_djinn");
    const [cartes, guides] = await Promise.all([table("cartes_jeux"), table("guides_experts", "id,titre,theme,contenu")]);
    memoire = { donnees: { cartes, reglages, guides }, jusque: maintenant + FRAICHEUR_MS, verifie: maintenant };
    await copie().setJSON("derniere", memoire.donnees).catch((err) => console.warn("Copie de secours non enregistrée :", err.message));
  } catch (err) {
    const donnees = memoire?.donnees || await copie().get("derniere", { type: "json" }).catch(() => null);
    console.error(err.message, donnees ? "— la copie de secours est utilisée" : "— aucune copie de secours");
    if (!donnees) throw err;
    memoire = { donnees, jusque: maintenant + NOUVEL_ESSAI_MS, verifie: maintenant + NOUVEL_ESSAI_MS };
  }
}

async function aJour() {
  if (!memoire || Date.now() >= memoire.jusque) return false;
  if (Date.now() - memoire.verifie < VERIFICATION_MS) return true;
  const connue = memoire.donnees.reglages.version;
  if (connue === undefined) return true; /* base sans numéro de version */
  const lue = await supabase("config_djinn?select=version&order=id", { delai: 1500 }).then(([l]) => l?.version, () => connue);
  if (lue !== connue) return false;
  memoire.verifie = Date.now();
  return true;
}

export async function boutique() {
  await (lecture ||= aJour().then((bon) => bon || lire()).finally(() => { lecture = null; }));
  const { donnees } = memoire;
  return { ...donnees, reglages: enVigueur(donnees.reglages) };
}

/* Après un enregistrement dans /admin : la prochaine lecture repart de Supabase */
export const oublier = () => { if (memoire) memoire.jusque = 0; };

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
