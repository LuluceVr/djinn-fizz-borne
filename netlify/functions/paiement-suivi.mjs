import { lirePaiement, ouvrirAcces } from "../lib/acces.mjs";
import { verifier } from "../lib/jetons.mjs";
import { suivreDemande } from "../lib/comptoir.mjs";
import { annuler, annulerSolo, suivre, suivreSolo } from "../lib/sumup.mjs";

const SANS_CACHE = { "Cache-Control": "no-store" };

/* Où en est ce paiement ? Avec « renonce », il est d'abord annulé. Dans les deux cas, un paiement abouti ouvre la borne.
   Jeton « p » : QR code du client ; « t » : montant envoyé au téléphone de l'équipe ; « l » : lecteur SumUp Solo. */
export default async (req) => {
  const demande = await req.json().catch(() => null);
  const acces = verifier(demande?.suivi, "ptl");
  if (!acces) return Response.json({ etat: "expire" }, { status: 403, headers: SANS_CACHE });
  const { reference: id, centimes, achat } = lirePaiement(acces, acces.type);
  try {
    const renonce = demande.renonce === true;
    const suivi = acces.type === "t"
      ? await suivreDemande(id, centimes, renonce)
      : { etat: await (acces.type === "l" ? (renonce ? annulerSolo : suivreSolo) : renonce ? annuler : suivre)(id, centimes) };
    return Response.json(suivi.etat === "paye" ? { etat: "paye", ...ouvrirAcces(achat) } : suivi, { headers: SANS_CACHE });
  } catch (err) {
    console.error("Suivi du paiement :", err.message);
    return Response.json({ etat: "attente" }, { status: 502, headers: SANS_CACHE }); /* passager : la borne redemande */
  }
};

export const config = { path: "/api/paiement/suivi", method: "POST" };
