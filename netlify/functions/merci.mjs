import { signerJusque, verifier } from "../lib/jetons.mjs";
import { suivreReference } from "../lib/sumup.mjs";

const ESSAIS_AUTOMATIQUES = 15;
const PRIVE = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };

function page(titre, texte, { statut = 200, suite = "", auto = false } = {}) {
  return new Response(`<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${titre} — Djinn Fizz</title>
${auto ? `<meta http-equiv="refresh" content="4;url=${suite}">` : ""}
<style>
@font-face { font-family: Lora; src: url(/fonts/lora.woff2) format("woff2"); font-weight: 400 700; font-display: swap; }
* { box-sizing: border-box; margin: 0; }
body { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 24px 16px; background: radial-gradient(circle at 50% 10%, #2c1a55, #0b0714 75%); color: #f8fafc; font: 1rem/1.5 system-ui, sans-serif; text-align: center; }
h1 { font: 600 1.5rem/1.25 Lora, Georgia, serif; color: #ffe082; }
p { max-width: 32rem; color: #cbd5e1; }
a { display: inline-flex; align-items: center; min-height: 48px; padding: 10px 22px; border-radius: 999px; background: linear-gradient(135deg, #f5c542, #d9a520); color: #140c24; font-weight: 650; text-decoration: none; }
</style></head><body><h1>${titre}</h1><p>${texte}</p>${suite ? `<a href="${suite}">Vérifier maintenant</a>` : ""}</body></html>`, {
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
  const essai = Math.max(0, Number.parseInt(searchParams.get("n"), 10) || 0);
  const acces = verifier(jeton, "r");
  if (!acces) return page("Ce lien n'est plus valable", "Il fonctionne 24 heures après le paiement. L'équipe de la boutique peut vous aider.", { statut: 403 });

  const [reference, centimes] = acces.contenu.split("_");
  let etat = "attente";
  try {
    etat = await suivreReference(reference, Number(centimes));
  } catch (err) {
    console.error("Retour de paiement :", err.message);
  }
  if (etat === "paye") {
    /* Même échéance que ce lien : le rouvrir rend le même jeu, sans prolonger les 24 heures */
    const telephone = signerJusque("d", acces.fin / 1000, reference);
    return new Response(null, { status: 302, headers: { ...PRIVE, Location: `/main.html#${telephone}` } });
  }
  if (etat !== "attente") return page("Le paiement n'a pas abouti", "Vos cartes restent dans la lampe. Demandez un nouveau QR code sur la borne, ou réglez en caisse.");
  return page("Vérification du paiement…", "SumUp n'a pas encore confirmé votre règlement. Vos cartes s'ouvriront ici dès sa réponse.", {
    suite: `/merci?p=${jeton}&amp;n=${essai + 1}`,
    auto: essai < ESSAIS_AUTOMATIQUES
  });
};

export const config = { path: "/merci", method: "GET" };
