import { lire } from "../lib/visuels.mjs";

/* Les images de l'espace privé, pour la borne et /admin. Un nom ne sert qu'une fois : l'image derrière ne change jamais. */
export default async (req, context) => {
  const { usage, fichier } = context.params;
  try {
    const webp = await lire(`${usage}/${fichier}`);
    if (!webp) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
    return new Response(webp, {
      headers: {
        "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex",
        "Cache-Control": "public, max-age=604800, immutable",
        "Netlify-CDN-Cache-Control": "public, durable, max-age=86400"
      }
    });
  } catch (err) {
    console.error("Visuel indisponible :", err.message);
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};

export const config = { path: "/visuels/:usage/:fichier", method: "GET" };
