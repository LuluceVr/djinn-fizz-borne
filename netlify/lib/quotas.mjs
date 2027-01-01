import { empreinte } from "./jetons.mjs";
import { clesPerimees, magasin } from "./temporaire.mjs";

/* Garde-fous des appels facturés : dictée, questions au Djinn, réponses lues à voix haute.
   Deux compteurs : par connexion et par heure (réglable dans /admin), puis toutes connexions et par jour. Le second
   borne la dépense même si un abus vient de partout à la fois. L'appel est compté AVANT d'être fait. */
const NOM = "quotas";
const JOUR_EN_HEURES = 12; /* limite du jour = 12 × la limite de l'heure */
const ESSAIS = 6;
const HEURE_S = 3600;
const secondes = () => Math.floor(Date.now() / 1000);

/* Vrai si l'appel passe. « etag » : deux appels simultanés ne sont jamais comptés pour un seul. */
async function compter(cle, limite) {
  for (let essai = 0; essai < ESSAIS; essai++) {
    const lu = await magasin(NOM).getWithMetadata(cle, { type: "json" });
    const n = lu?.data?.n || 0;
    if (n >= limite) return false;
    const { modified } = await magasin(NOM).setJSON(cle, { n: n + 1 }, lu ? { onlyIfMatch: lu.etag } : { onlyIfNew: true });
    if (modified) return true;
    await new Promise((suite) => setTimeout(suite, 15 + Math.random() * 60));
  }
  return false; /* trop d'appels au même instant : ce n'est pas un client qui parle */
}

/* L'échéance ouvre la clé, comme les autres dépôts : le ménage efface les compteurs passés. */
const periode = (duree) => ((Math.floor(secondes() / duree) + 1) * duree).toString(36);

/* Compteurs illisibles ou impossibles à écrire : la dépense ne peut plus être bornée pour de bon. Les appels audio, les plus
   chers, sont alors refusés ; le tchat garde une petite réserve, comptée dans la mémoire de ce serveur. */
const RESERVE = { tchat: 20 }; /* par heure, toutes connexions réunies */
const reserve = new Map();
function surReserve(service) {
  const cle = `${service}.${periode(HEURE_S)}`, n = reserve.get(cle) || 0;
  if (n >= (RESERVE[service] || 0)) return false;
  if (!n) for (const vieille of reserve.keys()) if (!vieille.endsWith(`.${periode(HEURE_S)}`)) reserve.delete(vieille);
  reserve.set(cle, n + 1);
  return true;
}

/* La bibliothèque de stockage réessaie près de 30 secondes : le client n'attend pas tant. Une panne constatée vaut 30 secondes. */
const ATTENTE_MS = 3000, PANNE_MS = 30_000;
let panneJusque = 0;
async function sansAttendre(travail) {
  if (Date.now() < panneJusque) throw new Error("panne constatée à l'instant");
  let minuterie;
  const limite = new Promise((_, echec) => { minuterie = setTimeout(() => echec(new Error("le stockage ne répond pas")), ATTENTE_MS); });
  try {
    return await Promise.race([travail(), limite]);
  } catch (err) {
    panneJusque = Date.now() + PANNE_MS;
    throw err;
  } finally {
    clearTimeout(minuterie);
  }
}

export async function permis(service, parHeure, adresse) {
  try {
    const connexion = empreinte(`connexion ${adresse || "inconnue"}`); /* l'adresse elle-même n'est pas conservée */
    return await sansAttendre(async () => await compter(`${periode(HEURE_S)}-${service}.${connexion}`, parHeure)
      && await compter(`${periode(24 * HEURE_S)}-${service}.total`, parHeure * JOUR_EN_HEURES));
  } catch (err) {
    const passe = surReserve(service);
    console.error(`Compteur anti-abus indisponible, ${service} ${passe ? "sur la réserve" : "refusé"} :`, err.message);
    return passe;
  }
}

export async function effacerQuotas() {
  await Promise.all((await clesPerimees(NOM)).map((cle) => magasin(NOM).delete(cle)));
}
