/* Faux Supabase (réglages, cartes, jeux, formules, TVA, visuels et leur espace de stockage) et vrai stockage Netlify Blobs, en local. */
import { createHash } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { BlobsServer } from "@netlify/blobs/server";
import { FORMULES, JEUX, TAUX } from "../../netlify/lib/catalogue.mjs";

export async function stockage() {
  const serveur = new BlobsServer({ directory: mkdtempSync(path.join(tmpdir(), "djinn-")), token: "test" });
  const { port } = await serveur.start();
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: `http://127.0.0.1:${port}`, uncachedEdgeURL: `http://127.0.0.1:${port}`, siteID: "test", token: "test" })).toString("base64");
  return serveur;
}

/* Réponse d'OpenRouter au fil de l'eau, coupée n'importe où, même au milieu d'une ligne ou d'une lettre accentuée */
export function fluxIA(texte, { taille = 7, erreur = "" } = {}) {
  const envois = texte.match(/\s*\S+\s*?/g) || [];
  const octets = Buffer.from([": OPENROUTER PROCESSING\n", ...envois.map((m) => `data: ${JSON.stringify({ choices: [{ delta: { content: m } }] })}\n`), erreur ? `data: ${JSON.stringify({ error: { message: erreur } })}\n` : "data: [DONE]\n"].join("\n"));
  let i = 0;
  return new Response(new ReadableStream({ pull(sortie) { if (i >= octets.length) return sortie.close(); sortie.enqueue(new Uint8Array(octets.subarray(i, i += taille))); } }), { headers: { "Content-Type": "text/event-stream" } });
}

/* Une ligne modifiée change de révision, et le numéro de version des réglages avance, comme avec les déclencheurs de la base. */
export function fauxSupabase({ cartes, guides = [{ id: 1, titre: "", theme: "", contenu: "" }], reglages, jeux = JEUX, formules = FORMULES, taux = TAUX, medias = [], produits = [] }) {
  const base = {
    ligne: { id: 1, version: 1, modifie_le: "2027-01-01T00:00:00Z", brouillon: null, ...reglages }, appels: [], panne: false,
    tables: structuredClone({ cartes_jeux: cartes, guides_experts: guides, jeux, formules, taux_tva: taux, medias }),
    fichiers: new Map() /* espace « visuels » : nom → { octets, type, depuis } */
  };
  const espace = (chemin, { method = "GET", body, headers }) => {
    const nom = chemin.replace(/^(?:authenticated\/|list\/)?visuels\/?/, "");
    if (method === "POST" && chemin.startsWith("list/")) {
      const { prefix } = JSON.parse(body);
      return Response.json([...base.fichiers].filter(([n]) => n.startsWith(`${prefix}/`)).map(([n, f]) => ({ name: n.slice(prefix.length + 1), created_at: f.depuis })));
    }
    if (method === "POST") { base.fichiers.set(nom, { octets: Buffer.from(body), type: headers["Content-Type"], depuis: new Date().toISOString() }); return Response.json({ Key: `visuels/${nom}` }); }
    if (method === "DELETE") { JSON.parse(body).prefixes.forEach((n) => base.fichiers.delete(n)); return Response.json([]); }
    const fichier = base.fichiers.get(nom);
    return fichier ? new Response(fichier.octets, { headers: { "Content-Type": fichier.type } }) : Response.json({ statusCode: "404" }, { status: 400 });
  };
  base.repondre = (url, { method = "GET", body, headers } = {}) => {
    const { pathname, searchParams } = new URL(url);
    const nom = pathname.split("/").pop();
    base.appels.push(`${method} ${nom}`);
    if (base.panne) return new Response("", { status: 500 });
    if (pathname.startsWith("/storage/v1/object/")) return espace(pathname.slice("/storage/v1/object/".length), { method, body, headers });
    if (nom === "djinn_chercher_produits") return Response.json(typeof produits === "function" ? produits(JSON.parse(body)) : produits);
    if (nom === "djinn_enregistrer_guide") { /* même règle que la fonction de la base */
      const d = JSON.parse(body), g = base.tables.guides_experts.find((x) => x.id === d.guide);
      if (!g || createHash("md5").update(`${g.titre}\n${g.theme || ""}\n${g.contenu}`).digest("hex") !== d.attendue) return Response.json([]);
      Object.assign(g, { titre: d.nouveau_titre, theme: d.nouveau_theme || null, contenu: d.nouveau_contenu, embedding: d.vecteur });
      base.ligne = { ...base.ligne, version: base.ligne.version + 1 };
      return Response.json([{ id: g.id }]);
    }
    const lignes = base.tables[nom], recu = body && JSON.parse(body);
    if (lignes) {
      if (method === "GET") return Response.json(lignes);
      base.ligne = { ...base.ligne, version: base.ligne.version + 1 };
      if (method === "POST") {
        const neuve = { ...recu, id: Math.max(0, ...lignes.map((l) => l.id)) + 1, revision: 1 };
        lignes.push(neuve);
        return Response.json([neuve], { status: 201 });
      }
      const filtre = (champ) => searchParams.get(champ)?.replace("eq.", "");
      const i = lignes.findIndex((l) => String(l.id) === filtre("id") && (!filtre("revision") || String(l.revision ?? 1) === filtre("revision")));
      if (i < 0) return Response.json([]);
      if (method === "DELETE") return Response.json(lignes.splice(i, 1));
      lignes[i] = { ...lignes[i], ...recu, revision: (lignes[i].revision ?? 1) + 1 };
      return Response.json([lignes[i]]);
    }
    const version = searchParams.get("version");
    if (version && version !== `eq.${base.ligne.version}`) return Response.json([]);
    if (method === "PATCH") base.ligne = { ...base.ligne, ...recu, version: base.ligne.version + 1 };
    return Response.json([base.ligne]);
  };
  return base;
}
