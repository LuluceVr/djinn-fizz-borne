/* Faux Supabase (une ligne de réglages, avec son numéro de version) et vrai stockage Netlify Blobs, en local. */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { BlobsServer } from "@netlify/blobs/server";

export async function stockage() {
  const serveur = new BlobsServer({ directory: mkdtempSync(path.join(tmpdir(), "djinn-")), token: "test" });
  const { port } = await serveur.start();
  process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: `http://127.0.0.1:${port}`, uncachedEdgeURL: `http://127.0.0.1:${port}`, siteID: "test", token: "test" })).toString("base64");
  return serveur;
}

export function fauxSupabase({ cartes, guides = [{ id: 1, titre: "", theme: "", contenu: "" }], reglages }) {
  const base = { ligne: { id: 1, version: 1, modifie_le: "2027-01-01T00:00:00Z", brouillon: null, ...reglages }, appels: [], panne: false };
  base.repondre = (url, { method = "GET", body } = {}) => {
    const { pathname, searchParams } = new URL(url);
    const nom = pathname.split("/").pop();
    base.appels.push(`${method} ${nom}`);
    if (base.panne) return new Response("", { status: 500 });
    if (nom === "cartes_jeux") return Response.json(cartes);
    if (nom === "guides_experts") return Response.json(guides);
    const version = searchParams.get("version");
    if (version && version !== `eq.${base.ligne.version}`) return Response.json([]);
    if (method === "PATCH") base.ligne = { ...base.ligne, ...JSON.parse(body), version: base.ligne.version + 1 };
    return Response.json([base.ligne]);
  };
  return base;
}
