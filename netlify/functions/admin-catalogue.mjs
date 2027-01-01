import { refusAdmin } from "../lib/administration.mjs";
import { oublier, supabase } from "../lib/cartes.mjs";
import { ICONES, LIVREE, LONGUEUR_CARTE, MECANIQUES, NOMS_TABLES, controlerLigne } from "../lib/catalogue.mjs";
import { traduireCarte } from "../lib/traductions.mjs";
import { effacer } from "../lib/visuels.mjs";

const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });
const JSON_RENDU = { "Content-Type": "application/json", Prefer: "return=representation" };
const CONFLIT = "Cette ligne a changé entre-temps, sur un autre appareil. Fermez la fenêtre, puis reprenez votre modification.";
const ORDONNEES = ["jeux", "formules", "medias"];
const numero = (v) => Number.isSafeInteger(v) && v > 0;

async function lire() {
  const [jeux, formules, taux, cartes, medias, [config]] = await Promise.all([
    ...Object.values(NOMS_TABLES).map((nom) => supabase(`${nom}?select=*&order=id`)),
    supabase("config_djinn?id=eq.1&select=version")
  ]);
  return { jeux, formules, taux, cartes, medias, version: config?.version };
}

/* Les traductions qui viennent encore du code sont montrées aussi : l'équipe relit ce que la borne affiche vraiment */
function montrerCarte(c) {
  const langues = traduireCarte({ ...c, texte_en: null, texte_es: null });
  return {
    ...c,
    texte_en: c.texte_en || langues.en?.texte || "", texte_es: c.texte_es || langues.es?.texte || "",
    suggestion_en: c.suggestion_en || langues.en?.boutique || "", suggestion_es: c.suggestion_es || langues.es?.boutique || "",
    a_revoir: Boolean(c.traduction_de) && c.traduction_de !== c.texte
  };
}
const montrer = (catalogue) => ({ ...catalogue, cartes: catalogue.cartes.map(montrerCarte), mecaniques: MECANIQUES, icones: ICONES, longueurCarte: LONGUEUR_CARTE });

/* Renvoie la ligne écrite, ou null si sa révision n'est plus celle que la page connaissait */
async function ecrire(table, id, revision, valeurs) {
  const [ligne] = id
    ? await supabase(`${NOMS_TABLES[table]}?id=eq.${id}&revision=eq.${revision}`, { method: "PATCH", headers: JSON_RENDU, body: JSON.stringify(valeurs) })
    : await supabase(NOMS_TABLES[table], { method: "POST", headers: JSON_RENDU, body: JSON.stringify(valeurs) });
  return ligne || null;
}

/* GET : tout le catalogue. PUT : « enregistrer » une ligne (sans « id » : la créer), « ordonner » les jeux, les formules ou les
   visuels, ou « supprimer » un visuel masqué. Un enregistrement agit tout de suite : un jeu en préparation reste masqué.
   « version » : celle des réglages avant et après, pour que l'autre onglet puisse encore enregistrer. */
export default async (req) => {
  const refus = refusAdmin(req);
  if (refus) return refus;
  try {
    const catalogue = await lire();
    if (req.method === "GET") return repondre(montrer(catalogue));
    const demande = await req.json().catch(() => null);
    const { action, table, id = null } = demande || {};
    if (!Object.hasOwn(NOMS_TABLES, String(table))) return repondre({ error: "Demande incomplète." }, 400);

    if (action === "ordonner") {
      const connus = new Map(catalogue[table].map((l) => [l.id, l]));
      if (!ORDONNEES.includes(table) || !Array.isArray(demande.ids) || new Set(demande.ids).size !== connus.size || !demande.ids.every((i) => connus.has(i))) return repondre({ error: "L'ordre reçu ne correspond plus à la liste. Rechargez la page." }, 409);
      for (const [rang, i] of demande.ids.entries()) if (connus.get(i).ordre !== rang + 1) await supabase(`${NOMS_TABLES[table]}?id=eq.${i}`, { method: "PATCH", headers: JSON_RENDU, body: JSON.stringify({ ordre: rang + 1 }) });
    } else if (action === "enregistrer") {
      const ancienne = id === null ? null : catalogue[table].find((l) => l.id === id);
      if (id !== null && !ancienne) return repondre({ error: "Cette ligne n'existe plus. Rechargez la page." }, 404);
      if (id !== null && !numero(demande.revision)) return repondre({ error: "Demande incomplète." }, 400);
      const { valeurs, erreurs } = controlerLigne(table, demande.valeurs, catalogue, id);
      if (Object.keys(erreurs).length) return repondre({ error: "Certains champs sont à corriger.", erreurs }, 422);
      if (!ancienne && ORDONNEES.includes(table)) valeurs.ordre = Math.max(0, ...catalogue[table].map((l) => l.ordre)) + 1;
      /* La traduction est liée au texte français relu : s'il change seul, la carte passe en français, et /admin le signale */
      if (table === "cartes" && (!ancienne || demande.relue === true)) valeurs.traduction_de = valeurs.texte;
      else if (table === "cartes" && !ancienne.traduction_de) valeurs.traduction_de = ancienne.texte;
      if (!await ecrire(table, id, demande.revision, valeurs)) return repondre({ error: CONFLIT }, 409);
    } else if (action === "supprimer" && table === "medias") {
      const visuel = catalogue.medias.find((m) => m.id === id);
      if (!visuel) return repondre({ error: "Ce visuel n'existe plus. Rechargez la page." }, 404);
      if (!numero(demande.revision)) return repondre({ error: "Demande incomplète." }, 400);
      if (visuel.actif) return repondre({ error: "Masquez d'abord ce visuel." }, 409);
      if (Object.values(visuel.fichiers).some((f) => LIVREE.test(f))) return repondre({ error: "Cette affiche est livrée avec la borne : elle se masque, sans se supprimer." }, 409);
      const jeu = catalogue.jeux.find((j) => j.coffret_id === id);
      if (jeu) return repondre({ error: `Le jeu « ${jeu.titre} » utilise ce coffret. Choisissez-lui-en un autre d'abord.` }, 409);
      const [efface] = await supabase(`medias?id=eq.${id}&revision=eq.${demande.revision}`, { method: "DELETE", headers: { Prefer: "return=representation" } });
      if (!efface) return repondre({ error: CONFLIT }, 409);
      /* Fichiers encore là après une panne : le ménage de la nuit les efface */
      await effacer(Object.values(efface.fichiers)).catch((err) => console.error("Fichiers du visuel non effacés :", err.message));
    } else return repondre({ error: "Action inconnue." }, 400);

    oublier();
    return repondre({ ...montrer(await lire()), versionAvant: catalogue.version });
  } catch (err) {
    console.error("Catalogue de l'administration :", err.message);
    return repondre({ error: "La base ne répond pas, ou a refusé l'enregistrement. Rechargez la page avant de réessayer." }, 503);
  }
};

export const config = {
  path: "/api/admin/catalogue",
  method: ["GET", "PUT"],
  rateLimit: { windowLimit: 90, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
