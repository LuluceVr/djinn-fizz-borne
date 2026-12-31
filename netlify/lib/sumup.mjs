import { randomBytes } from "node:crypto";

/* Paiement SumUp : par QR code sur le téléphone du client (« Hosted Checkout »), ou par l'application SumUp du
   téléphone de l'équipe. Rien n'est noté ici : l'état d'un paiement est toujours demandé à SumUp, et seul un
   paiement abouti du bon montant, chez le bon marchand, ouvre la borne. */
const API = "https://api.sumup.com";
const PAIEMENTS = "/v0.1/checkouts";
export const VALIDITE_MINUTES = 10;
const DEVISE = "EUR";

const cle = () => (process.env.SUMUP_API_KEY || "").trim();
const marchand = () => (process.env.SUMUP_MERCHANT_CODE || "").trim();

/* Une clé publique (sup_pk_…) est refusée par SumUp : autant ne pas proposer un paiement qui échouera. */
export const pret = () => Boolean(cle() && !cle().startsWith("sup_pk_") && marchand());

/* « pret », « apercu » (clé absente, hors du site public : l'écran se visite sans pouvoir payer) ou « ». */
export function etatReglement(reglages, context) {
  if (reglages.qr_sumup_actif !== true) return "";
  if (pret()) return "pret";
  return context.deploy?.context === "production" ? "" : "apercu";
}

async function appeler(chemin, options = {}) {
  const res = await fetch(API + chemin, {
    ...options,
    headers: { Authorization: `Bearer ${cle()}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(8000)
  });
  const corps = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(`SumUp ${res.status} : ${corps?.error_code || corps?.title || "sans détail"}`), { statut: res.status });
  return corps;
}

export const nouvelleReference = () => `djinn-${randomBytes(12).toString("hex")}`;

export async function creer({ reference, centimes, retour }) {
  const paiement = await appeler(PAIEMENTS, {
    method: "POST",
    body: JSON.stringify({
      checkout_reference: reference,
      amount: centimes / 100,
      currency: DEVISE,
      merchant_code: marchand(),
      description: "Djinn Fizz - jeu de cartes", /* visible sur la page de paiement : volontairement discret */
      redirect_url: retour,
      valid_until: new Date(Date.now() + VALIDITE_MINUTES * 60_000).toISOString(),
      hosted_checkout: { enabled: true }
    })
  });
  const { hostname, protocol } = new URL(paiement.hosted_checkout_url);
  if (protocol !== "https:" || !/(^|\.)sumup\.com$/.test(hostname)) throw new Error("Adresse de paiement inattendue");
  if (!/^[\w-]{8,64}$/.test(paiement.id || "")) throw new Error("SumUp n'a pas donné de numéro de paiement");
  return { id: paiement.id, url: paiement.hosted_checkout_url };
}

function conforme(p, centimes) {
  const juste = Math.round(p.amount * 100) === centimes && p.currency === DEVISE && p.merchant_code === marchand();
  if (!juste) console.error("Paiement SumUp inattendu (montant, devise ou marchand) :", p.id);
  return juste;
}

/* « paye », « refuse », « expire » ou « attente » */
function lireEtat(paiement, centimes) {
  if (paiement?.status === "FAILED") return "refuse";
  if (paiement?.status === "EXPIRED") return "expire";
  if (paiement?.status !== "PAID") return "attente";
  return conforme(paiement, centimes) ? "paye" : "refuse";
}

export const suivre = async (id, centimes) => lireEtat(await appeler(`${PAIEMENTS}/${id}`), centimes);

export async function suivreReference(reference, centimes) {
  const liste = await appeler(`${PAIEMENTS}?checkout_reference=${encodeURIComponent(reference)}`);
  return lireEtat(liste.find((p) => p.checkout_reference === reference), centimes);
}

/* Le client renonce : le QR code ne doit plus pouvoir encaisser. S'il vient de payer, SumUp refuse (409)
   et l'état réel est rendu. */
export async function annuler(id, centimes) {
  try {
    return lireEtat(await appeler(`${PAIEMENTS}/${id}`, { method: "DELETE" }), centimes);
  } catch (err) {
    if (err.statut !== 409) throw err;
    return suivre(id, centimes);
  }
}

/* ================= APPLICATION SUMUP DU TÉLÉPHONE DE L'ÉQUIPE ================= */
/* L'« Application identifier » déclaré chez SumUp pour la clé d'affiliation, au caractère près. */
const application = () => (process.env.SUMUP_APP_ID || "").trim() || "com.djinnfizz.borne";
const ESSAIS_MAX = 8;
const affiliation = () => (process.env.SUMUP_AFFILIATE_KEY || "").trim();

/* Un code marchand (court), un identifiant d'application (avec des points) ou une clé API, collés ici par erreur,
   ouvriraient SumUp sur un refus : le bouton reste alors masqué. */
const affiliationPlausible = () => /^[\w-]{20,}$/.test(affiliation()) && !/^sup_[ps]k_/.test(affiliation());
export const applicationPrete = () => pret() && affiliationPlausible();

/* SumUp refuse de voir deux fois la même référence : chaque essai de carte a la sienne, « référence-1 », « -2 »… */
const referenceEssai = (reference, essai) => `${reference}-${essai}`;

/* Lien qui ouvre l'application SumUp, montant déjà saisi. iPhone et Android n'emploient pas les mêmes noms. */
export function lienApplication({ reference, essai, centimes, retour, iphone }) {
  const montant = (centimes / 100).toFixed(2);
  const champs = {
    "affiliate-key": affiliation(),
    "app-id": application(),
    currency: DEVISE,
    title: "Djinn Fizz - jeu de cartes",
    "foreign-tx-id": referenceEssai(reference, essai),
    ...(iphone ? { amount: montant, callbacksuccess: retour, callbackfail: retour } : { total: montant, callback: retour })
  };
  return `sumupmerchant://pay/1.0?${Object.entries(champs).map(([nom, v]) => `${nom}=${encodeURIComponent(v)}`).join("&")}`;
}

async function transaction(reference) {
  try {
    return await appeler(`/v2.1/merchants/${encodeURIComponent(marchand())}/transactions?foreign_transaction_id=${encodeURIComponent(reference)}`);
  } catch (err) {
    if (err.statut === 404) return null; /* aucune carte présentée pour cet essai */
    throw err;
  }
}

/* { etat, essai } : où en est l'encaissement, et le numéro du prochain essai. Ce que le téléphone annonce au
   retour de SumUp n'est jamais cru : seule cette recherche compte. */
export async function suivreApplication(reference, centimes) {
  for (let essai = 1; essai <= ESSAIS_MAX; essai++) {
    const t = await transaction(referenceEssai(reference, essai));
    if (!t) return { etat: essai > 1 ? "refuse" : "attente", essai };
    if (t.status === "PENDING") return { etat: "attente", essai };
    if (t.status === "SUCCESSFUL") return { etat: conforme(t, centimes) ? "paye" : "refuse", essai };
  }
  return { etat: "expire", essai: ESSAIS_MAX };
}
