import { refusAdmin } from "../lib/administration.mjs";
import { oublier, supabase } from "../lib/cartes.mjs";
import { associerLecteur, listerLecteurs, pret } from "../lib/sumup.mjs";

const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });
const LIGNE = "config_djinn?id=eq.1";

const choisir = (id) => supabase(LIGNE, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", Prefer: "return=representation" },
  body: JSON.stringify({ sumup_reader_id: id })
}).finally(oublier);

/* GET : lecteurs associés au compte SumUp, et celui de la borne. PUT : « associer » (code affiché par le Solo) ou « choisir ».
   Comme le code caisse, le lecteur change tout de suite. L'interrupteur, lui, suit le brouillon. */
export default async (req) => {
  const refus = refusAdmin(req);
  if (refus) return refus;
  if (!pret()) return repondre({ error: "La clé secrète et le code marchand SumUp ne sont pas enregistrés." }, 409);
  try {
    let lecteurs = await listerLecteurs();
    if (req.method === "PUT") {
      const demande = await req.json().catch(() => null);
      if (demande?.action === "associer") {
        const code = String(demande.code ?? "").replace(/\s/g, "").toUpperCase();
        if (!/^[A-Z0-9]{8,9}$/.test(code)) return repondre({ error: "Le code du lecteur compte 8 ou 9 lettres et chiffres." }, 422);
        const lecteur = await associerLecteur(code, "Borne Djinn Fizz").catch((err) => { if ([400, 404, 409, 422].includes(err.statut)) return null; throw err; });
        if (!lecteur) return repondre({ error: "SumUp ne reconnaît pas ce code. Il change toutes les 5 minutes : relevez-en un nouveau sur le lecteur." }, 422);
        await choisir(lecteur.id);
        lecteurs = [...lecteurs.filter((l) => l.id !== lecteur.id), lecteur];
      } else if (demande?.action === "choisir") {
        if (demande.id && !lecteurs.some((l) => l.id === demande.id)) return repondre({ error: "Ce lecteur n'est plus associé à votre compte SumUp." }, 422);
        await choisir(demande.id || "");
      } else return repondre({ error: "Action inconnue." }, 400);
    }
    const [ligne] = await supabase(`${LIGNE}&select=sumup_reader_id,version`);
    return repondre({ lecteurs, choisi: ligne?.sumup_reader_id || "", version: ligne?.version });
  } catch (err) {
    console.error("Lecteur Solo, administration :", err.message);
    return repondre({ error: err.statut === 401 || err.statut === 403 ? "Votre clé SumUp n'a pas le droit de gérer les lecteurs." : "SumUp ou la base ne répond pas. Réessayez dans un instant." }, 503);
  }
};

export const config = {
  path: "/api/admin/solo",
  method: ["GET", "PUT"],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
