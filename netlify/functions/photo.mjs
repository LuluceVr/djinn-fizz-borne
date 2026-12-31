import { effacer, lire } from "../lib/photos.mjs";

const PRIVE = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer"
};

function page(titre, corps, statut = 200) {
  const html = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${titre} — Djinn Fizz</title>
<style>
@font-face { font-family: Lora; src: url(/fonts/lora.woff2) format("woff2"); font-weight: 400 700; font-display: swap; }
* { box-sizing: border-box; margin: 0; }
body { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; gap: 16px; padding: 24px 16px; background: radial-gradient(circle at 50% 10%, #2c1a55, #0b0714 75%); color: #f8fafc; font: 1rem/1.5 system-ui, sans-serif; text-align: center; }
h1 { font: 600 1.5rem/1.25 Lora, Georgia, serif; color: #ffe082; }
img { max-width: 100%; max-height: 66dvh; border: 2px solid #f5c542; border-radius: 14px; }
p { max-width: 32rem; color: #cbd5e1; }
a, button { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 10px 22px; border-radius: 999px; font: 650 1rem system-ui, sans-serif; text-decoration: none; }
a { background: linear-gradient(135deg, #f5c542, #d9a520); color: #140c24; }
button { border: 1px solid rgba(255, 255, 255, .3); background: none; color: #f8fafc; }
</style></head><body>${corps}</body></html>`;
  return new Response(html, {
    status: statut,
    headers: {
      ...PRIVE,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; font-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"
    }
  });
}

const absente = () => page("Photo effacée", `<h1>Cette photo n'est plus là</h1><p>Par discrétion, les photos du Studio sont effacées au bout d'une heure. Le Djinn sera ravi de vous en refaire une en boutique.</p>`, 404);

export default async (req, context) => {
  const { id } = context.params;
  const image = new URL(req.url).pathname.endsWith("/image");

  if (req.method === "POST" && !image) {
    await effacer(id);
    return page("Photo effacée", `<h1>Votre photo est effacée</h1><p>La photo enregistrée et son lien n'existent plus. À bientôt !</p>`);
  }
  if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405 });

  const jpeg = await lire(id);
  if (!jpeg) return image ? new Response(null, { status: 404, headers: PRIVE }) : absente();
  if (image) return new Response(jpeg, { headers: { ...PRIVE, "Content-Type": "image/jpeg" } });

  return page("Votre affiche", `<h1>Votre affiche est prête</h1>
<img src="/photo/${id}/image" alt="Votre affiche Djinn Fizz">
<a href="/photo/${id}/image" download="djinn-fizz.jpg">Enregistrer la photo</a>
<p>Sur iPhone, appuyez longuement sur la photo, puis « Enregistrer dans Photos ». Ce lien s'efface au bout d'une heure.</p>
<form method="post" action="/photo/${id}"><button>Effacer ma photo maintenant</button></form>`);
};

export const config = { path: ["/photo/:id", "/photo/:id/image"] };
