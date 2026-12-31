import { randomInt } from "node:crypto";
import { codeAttendu } from "./caisse.mjs";
import { empreinte, memeTexte, signer, verifier } from "./jetons.mjs";
import { VALIDITE_MINUTES, applicationPrete, lienApplication, nouvelleReference, suivreApplication } from "./sumup.mjs";
import { cleDatee, clesPerimees, magasin, perimee } from "./temporaire.mjs";

/* La borne dépose un montant ; le téléphone de l'équipe le relève et l'ouvre dans son application SumUp. */
const demandes = () => magasin("comptoir");
const JOURS_CONNECTE = 30;
const AFFICHEES = 5;
const referenceDe = (cle) => cle.slice(cle.indexOf("-") + 1);

export const comptoirOuvert = (reglages) => applicationPrete() && codeAttendu(reglages) !== "";

/* Changer le code caisse déconnecte tous les téléphones. */
const marque = (reglages) => empreinte(`telephone equipe ${codeAttendu(reglages)}`);
export const connecter = (reglages) => signer("c", JOURS_CONNECTE * 24, marque(reglages));
export function connecte(jeton, reglages) {
  const acces = verifier(jeton, "c");
  return Boolean(acces && codeAttendu(reglages) && memeTexte(acces.contenu, marque(reglages)));
}

export async function deposer(centimes) {
  const cle = cleDatee(VALIDITE_MINUTES, nouvelleReference());
  const numero = randomInt(10, 100); /* affiché des deux côtés, pour encaisser le bon client */
  await demandes().setJSON(cle, { centimes, numero, vue: false });
  return { cle, numero };
}

/* Côté borne : { etat, vue }. Renoncer retire d'abord la demande du téléphone. */
export async function suivreDemande(cle, centimes, renonce) {
  if (renonce) await demandes().delete(cle);
  const { etat } = await suivreApplication(referenceDe(cle), centimes);
  if (etat === "paye") await demandes().delete(cle);
  if (etat === "paye" || renonce) return { etat };
  const demande = await demandes().get(cle, { type: "json" });
  return { etat, vue: demande?.vue === true };
}

/* Côté téléphone : les demandes en attente, la plus récente d'abord, chacune avec son lien SumUp. */
export async function relever({ retour, iphone }) {
  const cles = (await demandes().list()).blobs.map((b) => b.key).filter((k) => !perimee(k)).sort().reverse().slice(0, AFFICHEES);
  const liste = await Promise.all(cles.map(async (cle) => {
    const trouvee = await demandes().getWithMetadata(cle, { type: "json" });
    if (!trouvee) return null; /* la borne vient de renoncer */
    const { data, etag } = trouvee;
    const reference = referenceDe(cle);
    const { etat, essai } = await suivreApplication(reference, data.centimes);
    /* « onlyIfMatch » : ne recrée pas une demande retirée entre-temps */
    if (!data.vue) await demandes().setJSON(cle, { ...data, vue: true }, { onlyIfMatch: etag });
    const payable = etat === "attente" || etat === "refuse";
    return {
      id: reference,
      numero: data.numero,
      prix: data.centimes / 100,
      etat,
      lien: payable ? lienApplication({ reference, essai, centimes: data.centimes, retour, iphone }) : ""
    };
  }));
  return liste.filter(Boolean);
}

export async function effacerDemandes() {
  const cles = await clesPerimees("comptoir");
  await Promise.all(cles.map((cle) => demandes().delete(cle)));
}
