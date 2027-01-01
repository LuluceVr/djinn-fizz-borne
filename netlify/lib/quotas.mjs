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

export async function permis(service, parHeure, adresse) {
  try {
    const connexion = empreinte(`connexion ${adresse || "inconnue"}`); /* l'adresse elle-même n'est pas conservée */
    return await compter(`${periode(HEURE_S)}-${service}.${connexion}`, parHeure)
      && await compter(`${periode(24 * HEURE_S)}-${service}.total`, parHeure * JOUR_EN_HEURES);
  } catch (err) {
    /* Stockage en panne : la limite par minute de Netlify protège encore, et la borne continue de servir */
    console.error("Compteur anti-abus indisponible :", err.message);
    return true;
  }
}

export async function effacerQuotas() {
  await Promise.all((await clesPerimees(NOM)).map((cle) => magasin(NOM).delete(cle)));
}
