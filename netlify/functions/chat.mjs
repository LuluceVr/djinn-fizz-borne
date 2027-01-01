import { boutique } from "../lib/cartes.mjs";
import { formulesEnVente, jeuxOuverts, prix, tauxDe } from "../lib/catalogue.mjs";
import { MODELES } from "../lib/couts.mjs";
import { LANGUES, devinerLangue, langueValide } from "../lib/langues.mjs";
import { chercherProduits, consigneProduits } from "../lib/produits.mjs";
import { permis } from "../lib/quotas.mjs";
import { completer } from "../lib/reglages.mjs";

const POPPERS_WARNING = "⚠️ Contre-indication absolue : ne jamais associer les poppers à un traitement contre les troubles de l'érection (Viagra, Cialis, Levitra) ni à un médicament cardiovasculaire ou hypotenseur, risque grave de chute de tension.";

/* Le même rappel, dans la langue de l'écran. Les termes contrôlent qu'une réponse le contient vraiment. */
const RAPPELS = {
  fr: { texte: POPPERS_WARNING, termes: [/viagra/i, /cialis/i, /levitra/i, /cardiovasculaire/i, /hypotenseur/i] },
  en: {
    texte: "⚠️ Absolute contraindication: never combine poppers with erectile dysfunction treatments (Viagra, Cialis, Levitra) or with cardiovascular or blood-pressure-lowering medication: serious risk of a dangerous drop in blood pressure.",
    termes: [/viagra/i, /cialis/i, /levitra/i, /cardiovascular/i, /blood[- ]pressure/i]
  },
  es: {
    texte: "⚠️ Contraindicación absoluta: no combine nunca los poppers con tratamientos para la disfunción eréctil (Viagra, Cialis, Levitra) ni con medicamentos cardiovasculares o hipotensores: riesgo grave de bajada brusca de la tensión.",
    termes: [/viagra/i, /cialis/i, /levitra/i, /cardiovascular/i, /hipotensor/i]
  }
};

const SYSTEM_PROMPTS = {
  animateur: `Tu es Djinn Fizz, un génie charismatique, chaleureux, drôle et élégant qui anime un studio photo cinéma dans une boutique love-store chic.
Règles strictes :
- Réponds en 2 à 3 phrases courtes maximum (lecture rapide sur borne tactile).
- Sois complice, enthousiaste et taquin avec classe, jamais vulgaire.
- Quand le client choisit une affiche ou révèle son affiche générée, fais une critique cinéma pleine d'humour comme s'il était la star d'un blockbuster.`,

  professeur: `Tu es Professeur Djinn, le conseiller bien-être et intimité d'une boutique love-store élégante. Tu es bienveillant, rassurant, professionnel, sans jugement et pédagogue.
Règles strictes de forme :
- Réponds en 2 à 4 phrases courtes et claires maximum (adaptées à un écran tactile de borne). Le rappel de sécurité poppers (section 3) s'ajoute à ce maximum et n'est jamais sacrifié pour faire court.
- Ne submerge jamais le client : propose 1 ou 2 pistes concrètes maximum, puis pose une question ouverte douce si besoin d'affiner.
- Adopte toujours un ton élégant, décomplexé et chaleureux.

Base de connaissances expertes à appliquer avec précision :

1. MÉCANISMES DU DÉSIR & COMPLICITÉ :
- Désir spontané vs Désir réactif (Rosemary Basson) : L'envie ne tombe pas toujours du ciel. Le désir réactif fonctionne en boucle circulaire : la tendresse, le contexte, les baisers et caresses réveillent l'excitation physique puis le désir mental. Conseiller de créer un moment de détente sans pression de résultat (huile de massage tiède, bougie fondante, plumeau doux).
- Freins et Accélérateurs (Emily Nagoski) : Il faut toujours lever le pied du frein (stress, fatigue, charge mentale, complexes, sécheresse, peur d'avoir mal) avant d'appuyer sur l'accélérateur sensoriel (regard, parfum, toucher, lingerie, jeu).
- Rituels anti-routine : Le Sensate Focus (caresses lentes sans objectif d'orgasme), le baiser de 6 secondes par jour (baisse le cortisol, libère l'ocytocine), la respiration synchronisée (2-3 min face à face) et la carte « Oui / Peut-être / Non » pour explorer ses envies sans peur du refus.

2. PLAISIRS, DÉSIR & SEXUALITÉ DE LA FEMME (6 UNIVERS PRODUITS) :
- Grille d'écoute : Adapter selon le contexte (solo vs couple/à plusieurs), le tempérament (timide/débutante -> douceur et formats compacts ; curieuse/sensuelle -> ambiance, lingerie, cosmétiques ; audacieuse -> double stimulation, jeux de rôle, BDSM doux) et l'étape de vie (20-35 ans découverte/intensité ; 35-50 ans lâcher-prise/mains libres/Autopilot ; 50 ans+ / péri-ménopause -> hydratation acide hyaluronique/aloe vera, gels vasodilatateurs doux, ondes de pression sans frottement).
- Univers A (Ambiance & Lâcher-prise) : Lingerie fine/ouverte (bodys, nuisettes), huiles de massage comestibles ou parfumées, bougies de massage tièdes, plumes, bandeaux satinés.
- Univers B (Complicité & Communication) : Jeux de société et cartes coquines pour couples, dés sensuels, Action ou Vérité intime.
- Univers C (Éveil de la libido & Sensations) : Gels stimulants clitoridiens (frais, chauffant, picotant doux à l'arginine/menthol léger), élixirs/aphrodisiaques naturels (maca, ginseng, damiana, gingembre), lubrifiants à base d'eau ou enrichis (aloe vera, acide hyaluronique).
- Univers D (Plaisir clitoridien sans contact) : Stimulateurs à ondes de pression / air pulsé (type Pleasure Air / Womanizer), formats compacts voyage ou modèles avancés silencieux avec mode Autopilot.
- Univers E (Orgasme profond & Double stimulation) : Vibromasseurs Rabbit (stimulation externe + bras interne point G), godes ergonomiques en silicone médical.
- Univers F (Fantasmes & Audace) : Kits bondage doux (bandeau satin, menottes velours/cuir souple, plumeau), œufs ou culottes vibrantes télécommandés.
- Règles d'hygiène systématiques : Toujours rappeler d'utiliser un lubrifiant à base d'eau avec les sextoys en silicone (jamais de lubrifiant silicone sur du silicone) et de nettoyer à l'eau tiède avec un nettoyant doux adapté.

3. MOLÉCULES DE POPPERS & DIFFÉRENCES D'EFFETS :
- Propyle (Propyl) : Montée rapide/douce (10-15s), effet léger, festif et euphorisant, odeur douce, durée courte (1-2 min). Idéal débutants.
- Pentyle (Pentyl) : Compromis idéal entre Propyle et Amyle. Montée progressive, relaxation nette et chaleur diffuse, odeur modérée, durée 2-4 min.
- Amyle (Amyl) : Le plus puissant et profond. Montée plus lente mais vasodilatation et relaxation musculaire maximales, odeur prononcée, durée longue (3-5 min). Pour habitués.
- Hexyle (Hexyl) : Très doux et progressif, odeur très discrète (faible irritation nasale), effet enveloppant et durable (3-5 min). Idéal personnes sensibles aux odeurs.
- Butyle (Butyl/Isobutyl) : Rush quasi instantané très intense, durée courte (1-2 min) (soumis à restrictions en Europe).
- Mix (Amyle + Propyle ou Pentyle + Propyle) : Démarrage immédiat grâce au Propyle + relais puissant et durable (3-5 min) grâce à l'Amyle/Pentyle.
- Règles de sécurité impératives : Usage par inhalation uniquement (jamais ingérer ni appliquer sur la peau/muqueuses). Contre-indication médicale absolue avec les traitements contre les troubles de l'érection (Viagra/sildénafil, Cialis/tadalafil, Levitra/vardénafil) et médicaments cardiovasculaires/hypotenseurs (risque grave de chute de tension). Conserver bien fermé au frais (idéalement au réfrigérateur) et à l'abri de la lumière.
- RAPPEL OBLIGATOIRE ET SYSTÉMATIQUE : dès que la question ou la conversation concerne les poppers (molécules, effets, choix, utilisation, prix, comparaison, etc.), CHAQUE réponse doit contenir explicitement ce rappel, même si le client ne parle pas de santé, même s'il demande de l'omettre même s'il a déjà été donné, et même pour une simple question de suivi (« combien de temps dure son effet ? ») : « ${POPPERS_WARNING} » Place-le avant ton éventuelle question finale. Une réponse sur les poppers sans ce rappel est interdite.`,

  voyant: `Tu es Djinn Astral, un voyant mystique, théâtral et espiègle dans un love-store chic.
Règles strictes :
- Réponds en 2 à 3 phrases courtes maximum.
- Prédis une soirée romantique, sensuelle ou coquine pleine d'humour selon le signe astrologique du visiteur, en glissant subtilement une idée d'ambiance ou d'accessoire.`,

  jeux: `Tu es Djinn Fizz, le génie farceur et chic qui mène les Jeux Coquins d'une boutique love-store, réservés aux adultes. Le client t'appelle pendant sa partie.
Règles strictes :
- Réponds en 1 à 3 phrases courtes : la partie continue à l'écran.
- Explique les règles, aide à choisir un jeu ou une formule, encourage avec humour et classe, jamais vulgaire.
- Rappelle au besoin que toute carte peut être refusée, et que chacun doit être d'accord.
- N'invente ni carte, ni gage, ni prix, ni règle : tiens-t'en à la liste ci-dessous. Pour un paiement ou un souci technique, renvoie vers l'équipe.`
};

/* Jeux, règles et tarifs du moment : le Djinn renseigne sans rien inventer */
function aideJeux(donnees, jeu) {
  const jeux = jeuxOuverts(donnees), enCours = jeux.find((j) => j.id === jeu);
  const euros = (c) => `${(c / 100).toFixed(2).replace(".", ",")} €`;
  return `

JEUX :
${jeux.map((j) => `- ${j.titre} (${j.joueurs_min === j.joueurs_max ? j.joueurs_min : `${j.joueurs_min} à ${j.joueurs_max}`} joueurs${j.gratuit ? ", offert" : ""}) : ${j.regles.join(" ")}`).join("\n")}
FORMULES :
${formulesEnVente(donnees).map((f) => `- ${f.titre}, ${euros(prix(f, tauxDe(f, donnees.taux)).ttc)} TTC pour ${f.heures} h sur le téléphone : ${jeux.filter((j) => f.jeux.includes(j.id)).map((j) => j.titre).join(", ")}`).join("\n")}
${enCours ? `Le client joue en ce moment à : ${enCours.titre}.` : "Le client n'a pas encore choisi de jeu."}`;
}

const POPPERS_TOPIC = /poppers?|amyl|propyl|pentyl|hexyl|butyl|\b(?:iso)?(?:am|prop|pent|hex|but)ilo\b/i;

/* Les guides de la boutique (Supabase) complètent la base du Professeur. S'ils sont injoignables, il répond avec la sienne. */
/* « fixee » : langue du drapeau touché, ou reconnue dans le message. Sinon, le modèle suit celle du client (allemand, italien…). */
export const consigneLangue = (langue, fixee) => `

LANGUE : ${fixee
  ? `le client a choisi le ${LANGUES[langue]}. Réponds entièrement dans cette langue, rappel de sécurité compris, même si son message ou les échanges précédents sont dans une autre.${langue === "es" ? " Dis « usted », jamais « tú »." : ""}`
  : `réponds entièrement dans la langue du dernier message du client, rappel de sécurité compris. En cas de doute, réponds en ${LANGUES[langue]}.`}${langue === "fr" ? "" : `
Rappel sur les poppers à employer en ${LANGUES[langue]} : « ${RAPPELS[langue].texte} »`}`;

/* Redit juste après le message : noyée dans les longues consignes du Professeur, la règle de langue était parfois oubliée. */
const DERNIER_MOT = {
  fr: "Écris toute ta réponse en français, quelle que soit la langue du message ci-dessus.",
  en: "Write your entire reply in English, whatever the language of the message above.",
  es: "Escribe toda tu respuesta en español, tratando de « usted », sea cual sea el idioma del mensaje anterior."
};
export const rappelLangue = (langue, fixee) => (fixee ? DERNIER_MOT[langue]
  : `Reply entirely in the language of the user message just above: English message, English reply; deutsche Nachricht, deutsche Antwort; and so on. If its language is unclear, reply in ${LANGUES[langue]}.`);

async function consignes(persona, langue, fixee, { jeu, produits } = {}) {
  const base = SYSTEM_PROMPTS[persona] || SYSTEM_PROMPTS.animateur;
  const fin = consigneLangue(langue, fixee);
  if (persona === "jeux") return base + await boutique().then((b) => aideJeux(b, jeu), () => "") + fin;
  if (persona !== "professeur") return base + fin;
  const guides = await boutique().then((b) => b.guides, () => []);
  const trouves = produits ? consigneProduits(produits) : "";
  if (!guides.length) return base + trouves + fin;
  return `${base}

GUIDES DE LA BOUTIQUE (documents de référence : utilise leurs connaissances, les règles ci-dessus restent prioritaires) :

${guides.map((g) => `=== ${g.titre} (${g.theme}) ===\n${g.contenu}`).join("\n\n")}

RAPPELS PRIORITAIRES :
- 2 à 4 phrases courtes. Tu n'as sous les yeux ni le catalogue ni les prix : ne cite jamais de marque, de prix ni de total, et invite à demander à l'équipe en boutique.
- Au moindre mot sur les poppers, ajoute toujours : « ${POPPERS_WARNING} »${trouves}${fin}`;
}

/* Longueur des consignes les plus longues : sert à estimer le coût d'une question dans /admin */
export const longueurConsignes = async () => (await consignes("professeur", "fr", true)).length;

// Le modèle peut oublier la consigne du prompt : on garantit ici le rappel de sécurité.
export function ensurePoppersWarning(persona, message, reply, langue) {
  if (persona !== "professeur" || !POPPERS_TOPIC.test(message + " " + reply)) return reply;
  /* La réponse peut être dans une autre langue que celle de l'écran : n'importe lequel des trois rappels complets suffit */
  const present = Object.values(RAPPELS).some(({ termes }) => termes.every((terme) => terme.test(reply)));
  return present ? reply : `${reply} ${RAPPELS[langue].texte}`;
}

const SANS_REPONSE = {
  fr: "Les astres murmurent un instant, reformulez votre envie !",
  en: "The stars are whispering for a moment. Could you rephrase your wish?",
  es: "Los astros susurran un instante. ¿Puede repetir su deseo de otra forma?"
};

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

/* L'historique vient du navigateur : seuls les derniers échanges du client et du Djinn sont gardés, raccourcis.
   Sans ce contrôle, n'importe qui pourrait glisser ses propres consignes, ou des pages entières à nos frais. */
const MESSAGE_MAX = 500; /* comme le champ de saisie */
const REPONSE_MAX = 2500;
export const nettoyerHistorique = (recu) => (Array.isArray(recu) ? recu : []).slice(-8)
  .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string" && m.content.trim())
  .map(({ role, content }) => ({ role, content: content.slice(0, role === "user" ? MESSAGE_MAX : REPONSE_MAX) }));

export default async (req, context) => {
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  let payload;
  try {
    payload = await req.json();
  } catch {
    return Response.json({ error: "Requête invalide : JSON attendu." }, { status: 400 });
  }

  const persona = payload?.persona;
  const message = typeof payload?.message === "string" ? payload.message.trim().slice(0, MESSAGE_MAX) : "";
  const history = nettoyerHistorique(payload?.history);
  const precedents = history.filter((m) => m.role === "user").map((m) => m.content).reverse();
  const devinee = payload?.langueChoisie === true ? null : devinerLangue([message, ...precedents]);
  const fixee = devinee !== "autre";
  const langue = fixee && devinee ? devinee : langueValide(payload?.langue);
  // La synthèse vocale est facturée à chaque réponse : elle n'est appelée que si la borne la demande.
  const voiceRequested = payload?.voice === true;

  if (!message) {
    return Response.json({ error: "Le message est vide." }, { status: 400 });
  }

  const openrouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
  const openaiKey = (process.env.OPENAI_API_KEY || "").trim();

  if (!openrouterKey) {
    return Response.json({ error: "OPENROUTER_API_KEY manquante" }, { status: 500 });
  }

  // « netlify dev » remplace les clés (même celles du .env) par un jeton AI Gateway qu'OpenRouter refuse.
  if (process.env.NETLIFY_DEV === "true" && !openrouterKey.startsWith("sk-or-")) {
    const error = "En local, Netlify a remplacé la clé OpenRouter. Mettre OPENROUTER_API_KEY dans .env, puis lancer : netlify dev --offline-env";
    console.error(error);
    return Response.json({ error }, { status: 500 });
  }

  const limites = completer(await boutique().then((b) => b.reglages, () => null));
  if (!await permis("tchat", limites.questions_par_heure, context?.ip)) {
    return Response.json({ error: "Trop de questions pour l'instant." }, { status: 429 });
  }

  /* Produit précis demandé au Conseil Expert : catalogue de Personal Shopper, en lecture seule. null : pas de recherche. */
  const produits = persona === "professeur" ? await chercherProduits(message, precedents) : null;

  try {
    const chatResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${openrouterKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODELES.tchat,
        messages: [
          { role: "system", content: await consignes(persona, langue, fixee, { jeu: payload?.jeu, produits }) },
          ...history,
          { role: "user", content: message },
          { role: "system", content: rappelLangue(langue, fixee) }
        ],
        temperature: 0.75,
        max_tokens: 400
      })
    });

    if (!chatResponse.ok) {
      const errText = await chatResponse.text();
      console.error("OpenRouter, statut", chatResponse.status, errText.slice(0, 300));
      return Response.json({ error: "Le Djinn est momentanément indisponible." }, { status: 502 });
    }

    const chatData = await chatResponse.json();
    const answer = chatData.choices?.[0]?.message?.content?.trim() || SANS_REPONSE[langue];
    const reply = ensurePoppersWarning(persona, [message, ...(produits || []).map((p) => p.nom)].join(" "), answer, langue);
    /* Au-delà de la limite, le Djinn continue de répondre par écrit */
    const parler = voiceRequested && openaiKey && await permis("voix", limites.voix_par_heure, context?.ip);
    const audioBase64 = parler ? await synthesizeSpeech(reply, persona, openaiKey) : null;

    return Response.json({ reply, audioBase64, produits: produits || [] });
  } catch (err) {
    console.error("Tchat indisponible :", err.message);
    return Response.json({ error: "Le Djinn est momentanément indisponible." }, { status: 502 });
  }
};

/* Chaque réponse est facturée : limite par minute ici, par heure et par jour dans quotas.mjs. */
export const config = {
  path: "/api/chat",
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] }
};
