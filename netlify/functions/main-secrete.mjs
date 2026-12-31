import { boutique, cartesTelephone, publier } from "../lib/cartes.mjs";
import { verifier } from "../lib/jetons.mjs";

/* Page mobile : échange le jeton du QR code contre ses cartes (une main de Soirée, ou le jeu complet à deux). */
export default async (req) => {
  try {
    const acces = verifier((await req.json().catch(() => null))?.jeton, "ds");
    if (!acces) return Response.json({ error: "Ce QR code n'est plus valable." }, { status: 403 });

    const { cartes } = await boutique();
    const numeros = acces.type === "s" ? acces.contenu.split("-").map(Number) : null;
    const main = numeros ? cartes.filter((c) => numeros.includes(c.id)).sort((a, b) => numeros.indexOf(a.id) - numeros.indexOf(b.id)) : cartesTelephone(cartes);
    return Response.json({ sorte: numeros ? "soiree" : "duo", fin: acces.fin, cartes: main.map(publier) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("Main secrète indisponible :", err.message);
    return Response.json({ error: "Les cartes sont momentanément indisponibles." }, { status: 503 });
  }
};

export const config = { path: "/api/main", method: "POST" };
