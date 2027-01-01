import { refusAdmin } from "../lib/administration.mjs";
import { POIDS_MAX, USAGES, deposer, redessiner } from "../lib/visuels.mjs";

const repondre = (corps, status = 200) => Response.json(corps, { status, headers: { "Cache-Control": "no-store" } });

/* Reçoit une image, la contrôle, la redessine et la dépose. La fiche qui s'en sert s'enregistre ensuite, avec le catalogue. */
export default async (req) => {
  const refus = refusAdmin(req);
  if (refus) return refus;
  const usage = new URL(req.url).searchParams.get("usage");
  if (!USAGES.includes(usage)) return repondre({ error: "Demande incomplète." }, 400);
  if (Number(req.headers.get("content-length")) > POIDS_MAX) return repondre({ error: "Cette image est trop lourde : 4 Mo au plus." }, 413);
  let webp;
  try {
    webp = await redessiner(Buffer.from(await req.arrayBuffer()), usage);
  } catch (err) {
    if (err.refus) return repondre({ error: err.message }, 422);
    console.error("Image illisible :", err.message);
    return repondre({ error: "Cette image est abîmée ou illisible." }, 422);
  }
  try {
    return repondre({ cle: await deposer(webp, usage), poids: webp.length }, 201);
  } catch (err) {
    console.error("Visuel non déposé :", err.message);
    return repondre({ error: "L'image est correcte, mais Supabase ne l'a pas enregistrée. Réessayez dans un instant." }, 503);
  }
};

export const config = {
  path: "/api/admin/visuels",
  method: "POST",
  rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
