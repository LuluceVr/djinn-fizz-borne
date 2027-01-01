import { jetonTelephone, lirePaiement } from "../lib/acces.mjs";
import { verifier } from "../lib/jetons.mjs";
import { langueValide } from "../lib/langues.mjs";
import { suivreReference } from "../lib/sumup.mjs";

const ESSAIS_AUTOMATIQUES = 15;
const PRIVE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

const TEXTES = {
  fr: {
    verifier: "Vérifier maintenant",
    perime: ["Ce lien n'est plus valable", "L'accès aux cartes est terminé, ou l'adresse est incomplète. L'équipe de la boutique peut vous aider."],
    echec: ["Le paiement n'a pas abouti", "Vos cartes restent dans la lampe. Demandez un nouveau QR code sur la borne, ou réglez en caisse."],
    attente: ["Vérification du paiement…", "SumUp n'a pas encore confirmé votre règlement. Vos cartes s'ouvriront ici dès sa réponse."]
  },
  en: {
    verifier: "Check now",
    perime: ["This link is no longer valid", "Access to the cards has ended, or the address is incomplete. The shop team can help you."],
    echec: ["The payment did not go through", "Your cards are still in the lamp. Ask for a new QR code on the kiosk, or pay at the till."],
    attente: ["Checking your payment…", "SumUp has not confirmed your payment yet. Your cards will open here as soon as it does."]
  },
  es: {
    verifier: "Comprobar ahora",
    perime: ["Este enlace ya no es válido", "El acceso a las cartas ha terminado, o la dirección está incompleta. El equipo de la tienda puede ayudarle."],
    echec: ["El pago no se ha completado", "Sus cartas siguen en la lámpara. Pida un nuevo código QR en el quiosco, o pague en caja."],
    attente: ["Comprobando el pago…", "SumUp aún no ha confirmado su pago. Sus cartas se abrirán aquí en cuanto lo haga."]
  }
};

function page(langue, nom, { statut = 200, suite = "", auto = false } = {}) {
  const [titre, texte] = TEXTES[langue][nom];
  return new Response(`<!DOCTYPE html>
<html lang="${langue}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${titre} — Djinn Fizz</title>
${auto ? `<meta http-equiv="refresh" content="4;url=${suite}">` : ""}
<style>
@font-face { font-family: Lora; src: url(/fonts/lora.woff2) format("woff2"); font-weight: 400 700; font-display: swap; }
* { box-sizing: border-box; margin: 0; }
body { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 24px 16px; background: radial-gradient(circle at 50% 10%, #2c1a55, #0b0714 75%); color: #f8fafc; font: 1rem/1.5 system-ui, sans-serif; text-align: center; }
h1 { font: 600 1.5rem/1.25 Lora, Georgia, serif; color: #ffe082; }
p { max-width: 32rem; color: #cbd5e1; }
a { display: inline-flex; align-items: center; min-height: 48px; padding: 10px 22px; border-radius: 999px; background: linear-gradient(135deg, #f5c542, #d9a520); color: #140c24; font-weight: 650; text-decoration: none; }
</style></head><body><h1>${titre}</h1><p>${texte}</p>${suite ? `<a href="${suite}">${TEXTES[langue].verifier}</a>` : ""}</body></html>`, {
    status: statut,
    headers: {
      ...PRIVE,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; font-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"
    }
  });
}

/* Bouton de retour de la page SumUp : le téléphone qui a payé reçoit le jeu complet, si SumUp confirme. */
export default async (req) => {
  const { searchParams } = new URL(req.url);
  const jeton = searchParams.get("p");
  const langue = langueValide(searchParams.get("l"));
  const essai = Math.max(0, Number.parseInt(searchParams.get("n"), 10) || 0);
  const acces = verifier(jeton, "r");
  if (!acces) return page(langue, "perime", { statut: 403 });

  const { reference, centimes, achat } = lirePaiement(acces, "r");
  let etat = "attente";
  try {
    etat = await suivreReference(reference, centimes);
  } catch (err) {
    console.error("Retour de paiement :", err.message);
  }
  if (etat === "paye") {
    /* Même échéance et même formule que la borne : rouvrir ce lien rend le même jeu, sans rien prolonger */
    const telephone = jetonTelephone(reference.slice(-12), achat);
    return new Response(null, { status: 302, headers: { ...PRIVE, Location: `/main.html#${telephone}${langue === "fr" ? "" : `~~${langue}`}` } });
  }
  if (etat !== "attente") return page(langue, "echec");
  return page(langue, "attente", {
    suite: `/merci?p=${jeton}&amp;n=${essai + 1}&amp;l=${langue}`,
    auto: essai < ESSAIS_AUTOMATIQUES
  });
};

export const config = { path: "/merci", method: "GET" };
