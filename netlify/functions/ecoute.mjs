import { boutique } from "../lib/cartes.mjs";
import { MODELES } from "../lib/couts.mjs";
import { langueValide } from "../lib/langues.mjs";
import { permis } from "../lib/quotas.mjs";
import { completer } from "../lib/reglages.mjs";

/* Dictée au micro : le son part chez OpenAI pour être transcrit. Il n'est ni enregistré ici, ni écrit dans les journaux. */
const POIDS_MAX = 1_500_000; /* 15 secondes de voix pèsent moins de 300 Ko */
const TYPES = { "audio/webm": "webm", "audio/mp4": "mp4", "audio/ogg": "ogg", "audio/wav": "wav" };

/* Quelques mots de la boutique, pour que « huile » ne devienne pas « ville ». La langue parlée reste détectée :
   un visiteur peut dicter dans la sienne sans avoir touché de drapeau. */
const VOCABULAIRE = {
  fr: "Borne d'un love-store : huile de massage, lingerie, poppers, lubrifiant, sextoy, horoscope, cadeau coquin.",
  en: "Love store kiosk: massage oil, lingerie, poppers, lubricant, sex toy, horoscope, naughty gift.",
  es: "Quiosco de un love store: aceite de masaje, lencería, poppers, lubricante, juguete sexual, horóscopo, regalo picante."
};

/* Devant un silence, le modèle récite ce vocabulaire, à une virgule ou un tiret près : ce n'est pas une demande du client */
const lettres = (t) => t.normalize("NFD").replace(/[^a-z]/gi, "").toLowerCase();
const RECITS = Object.values(VOCABULAIRE).map(lettres);
const recite = (texte) => { const t = lettres(texte); return t.length > 25 && RECITS.some((v) => v.includes(t)); };

const refus = (statut, error) => Response.json({ error }, { status: statut });

export default async (req, context) => {
  const type = (req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  if (!TYPES[type]) return refus(415, "Format audio non pris en charge.");
  if (Number(req.headers.get("content-length")) > POIDS_MAX) return refus(413, "Message trop long.");
  const son = await req.arrayBuffer();
  if (!son.byteLength) return refus(400, "Aucun son reçu.");
  if (son.byteLength > POIDS_MAX) return refus(413, "Message trop long.");

  const cle = (process.env.OPENAI_API_KEY || "").trim();
  if (!cle) return refus(503, "La dictée n'est pas configurée.");
  const { dictees_par_heure: limite } = completer(await boutique().then((b) => b.reglages, () => null));
  if (!await permis("dictee", limite, context?.ip)) return refus(429, "Trop de dictées pour l'instant.");
  const langue = langueValide(new URL(req.url).searchParams.get("langue"));
  const envoi = new FormData();
  envoi.set("file", new Blob([son], { type }), `voix.${TYPES[type]}`);
  envoi.set("model", MODELES.dictee);
  envoi.set("prompt", VOCABULAIRE[langue]);
  try {
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}` },
      body: envoi,
      signal: AbortSignal.timeout(15_000)
    });
    if (!res.ok) throw new Error(`OpenAI, statut ${res.status}`);
    const texte = String((await res.json()).text || "").trim().slice(0, 500);
    return Response.json({ texte: recite(texte) ? "" : texte }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Dictée impossible :", err.message);
    return refus(502, "La dictée est momentanément indisponible.");
  }
};

/* Chaque dictée est facturée. Cette limite par minute arrête une rafale avant même d'atteindre la fonction ; celles de
   l'heure et du jour (quotas.mjs) bornent la dépense. */
export const config = {
  path: "/api/ecoute",
  method: "POST",
  rateLimit: { windowLimit: 15, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
