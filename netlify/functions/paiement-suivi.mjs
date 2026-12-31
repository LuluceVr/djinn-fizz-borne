import { ouvrirAcces } from "../lib/acces.mjs";
import { boutique } from "../lib/cartes.mjs";
import { verifier } from "../lib/jetons.mjs";
import { suivreDemande } from "../lib/comptoir.mjs";
import { annuler, suivre } from "../lib/sumup.mjs";

const SANS_CACHE = { "Cache-Control": "no-store" };

/* Où en est ce paiement ? Avec « renonce », il est d'abord annulé. Dans les deux cas, un paiement abouti ouvre la borne.
   Jeton « p » : QR code du client ; « t » : montant envoyé au téléphone de l'équipe. */
export default async (req) => {
  const demande = await req.json().catch(() => null);
  const acces = verifier(demande?.suivi, "pt");
  if (!acces) return Response.json({ etat: "expire" }, { status: 403, headers: SANS_CACHE });
  const [id, centimes] = acces.contenu.split(/_(?=\d+$)/);
  try {
    const renonce = demande.renonce === true;
    const suivi = acces.type === "t"
      ? await suivreDemande(id, Number(centimes), renonce)
      : { etat: await (renonce ? annuler : suivre)(id, Number(centimes)) };
    return Response.json(suivi.etat === "paye" ? { etat: "paye", ...ouvrirAcces((await boutique()).cartes) } : suivi, { headers: SANS_CACHE });
  } catch (err) {
    console.error("Suivi du paiement :", err.message);
    return Response.json({ etat: "attente" }, { status: 502, headers: SANS_CACHE }); /* passager : la borne redemande */
  }
};

export const config = { path: "/api/paiement/suivi", method: "POST" };
