import { boutique } from "../lib/cartes.mjs";
import { lireQuestion, lireReponse, ouvrirReponse, produitsDemandes } from "../lib/cerveau.mjs";
import { MODELES } from "../lib/couts.mjs";
import { permis } from "../lib/quotas.mjs";
import { completer } from "../lib/reglages.mjs";

const VOICES = {
  animateur: "onyx",
  jeux: "onyx",
  professeur: "echo",
  voyant: "fable"
};

async function synthesizeSpeech(text, persona, apiKey) {
  try {
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODELES.voix,
        voice: VOICES[persona] || "onyx",
        input: text
      })
    });

    if (!res.ok) {
      const hint = res.status === 401 ? "(clé OPENAI_API_KEY refusée : la remplacer puis redéployer)" : "";
      console.error("Synthèse vocale OpenAI en échec, statut", res.status, hint);
      return null;
    }
    return Buffer.from(await res.arrayBuffer()).toString("base64");
  } catch (err) {
    console.error("Synthèse vocale OpenAI injoignable :", err.message);
    return null;
  }
}

/* « flux » : réponse au fil de l'eau, une ligne JSON par envoi. { m } : des mots de plus ; { fin } : la réponse entière, contrôlée,
   et les produits ; { audio } : la voix, si elle est demandée. Une coupure sans « fin » est une erreur.
   Sans « flux », tout part d'un bloc : une borne restée ouverte pendant une mise en ligne garde son ancienne page. */
export default async (req, context) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }
  const recu = await req.json().catch(() => null);
  if (!recu) return Response.json({ error: "Requête invalide : JSON attendu." }, { status: 400 });
  const question = lireQuestion(recu);
  if (!question.message) return Response.json({ error: "Le message est vide." }, { status: 400 });

  const openrouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
  const openaiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (!openrouterKey) return Response.json({ error: "OPENROUTER_API_KEY manquante" }, { status: 500 });
  // « netlify dev » remplace les clés (même celles du .env) par un jeton AI Gateway qu'OpenRouter refuse.
  if (process.env.NETLIFY_DEV === "true" && !openrouterKey.startsWith("sk-or-")) {
    const error = "En local, Netlify a remplacé la clé OpenRouter. Mettre OPENROUTER_API_KEY dans .env, puis lancer : netlify dev --offline-env";
    console.error(error);
    return Response.json({ error }, { status: 500 });
  }

  const donnees = await boutique().catch(() => null), limites = completer(donnees?.reglages);
  if (!await permis("tchat", limites.questions_par_heure, context?.ip)) {
    return Response.json({ error: "Trop de questions pour l'instant." }, { status: 429 });
  }
  const produits = await produitsDemandes(question);

  const abandon = new AbortController(); /* client parti, ou question remplacée : la suite n'est plus demandée à l'IA */
  let reponse;
  try {
    reponse = await ouvrirReponse(question, { donnees, produits, signal: abandon.signal });
  } catch (err) {
    console.error("Tchat indisponible :", err.message);
    return Response.json({ error: "Le Djinn est momentanément indisponible." }, { status: 502 });
  }

  /* La voix est facturée : seulement si la borne la demande. Au-delà de la limite, le Djinn continue par écrit. */
  const voix = async (texte) => (recu.voice === true && openaiKey && !abandon.signal.aborted && await permis("voix", limites.voix_par_heure, context?.ip)
    ? synthesizeSpeech(texte, question.espace, openaiKey) : null);

  if (recu.flux !== true) {
    try {
      const reply = await lireReponse(reponse, question, { produits });
      return Response.json({ reply, audioBase64: await voix(reply), produits: produits || [] });
    } catch (err) {
      console.error("Tchat indisponible :", err.message);
      return Response.json({ error: "Le Djinn est momentanément indisponible." }, { status: 502 });
    }
  }

  const encodeur = new TextEncoder();
  return new Response(new ReadableStream({
    async start(sortie) {
      const envoyer = (objet) => { if (!abandon.signal.aborted) sortie.enqueue(encodeur.encode(`${JSON.stringify(objet)}\n`)); };
      try {
        const reply = await lireReponse(reponse, question, { produits, surMorceau: (m) => envoyer({ m }) });
        envoyer({ fin: { reply, produits: produits || [] } });
        const audio = await voix(reply);
        if (audio) envoyer({ audio });
      } catch (err) {
        if (!abandon.signal.aborted) console.error("Réponse du Djinn interrompue :", err.message);
      }
      if (!abandon.signal.aborted) sortie.close();
    },
    cancel() { abandon.abort(); }
  }), { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
};

/* Chaque réponse est facturée : limite par minute ici, par heure et par jour dans quotas.mjs. */
export const config = {
  path: "/api/chat",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
