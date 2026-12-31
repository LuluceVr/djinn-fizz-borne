import { PERSONNAGES, tamponner } from "../lib/cachet.mjs";
import { deposer } from "../lib/photos.mjs";
import { NUMERO, oublier, suivre } from "../lib/segmind.mjs";

const SANS_CACHE = { headers: { "Cache-Control": "no-store" } };

export default async (req) => {
  const { searchParams } = new URL(req.url);
  const numero = searchParams.get("numero") || "";
  const personnage = searchParams.get("personnage");
  if (!NUMERO.test(numero)) return Response.json({ etat: "echec" }, { status: 400 });

  let suivi, photo;
  try {
    suivi = await suivre(numero);
    if (suivi.etat !== "prete") return Response.json({ etat: suivi.etat }, SANS_CACHE);
    photo = await tamponner(suivi.image, PERSONNAGES.has(personnage) ? personnage : "animateur");
  } catch (err) {
    console.error("Suivi de l'affiche :", err.message);
    return Response.json({ etat: "attente" }, { ...SANS_CACHE, status: 502 }); /* passager : la borne réessaie */
  }

  /* Sans stockage, la photo s'affiche quand même sur la borne : seul le QR code manque. */
  const lien = await deposer(photo).then((cle) => `/photo/${cle}`, (err) => {
    console.error("Dépôt de la photo impossible :", err.message);
    return null;
  });
  await oublier(numero).catch((err) => console.error("Effacement chez Segmind, nouvel essai plus tard :", err.message));

  return Response.json({ etat: "prete", imageBase64: `data:image/jpeg;base64,${photo.toString("base64")}`, lien }, SANS_CACHE);
};

export const config = { path: "/api/affiche", method: "GET" };
