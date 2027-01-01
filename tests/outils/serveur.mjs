/* Faux Supabase (réglages, cartes, jeux, formules, TVA) et vrai stockage Netlify Blobs, en local. */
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

/* Une ligne modifiée change de révision, et le numéro de version des réglages avance, comme avec les déclencheurs de la base. */
export function fauxSupabase({ cartes, guides = [{ id: 1, titre: "", theme: "", contenu: "" }], reglages, jeux = JEUX, formules = FORMULES, taux = TAUX, produits = [] }) {
  const base = {
    ligne: { id: 1, version: 1, modifie_le: "2027-01-01T00:00:00Z", brouillon: null, ...reglages }, appels: [], panne: false,
    tables: structuredClone({ cartes_jeux: cartes, guides_experts: guides, jeux, formules, taux_tva: taux })
  };
  base.repondre = (url, { method = "GET", body } = {}) => {
    const { pathname, searchParams } = new URL(url);
    const nom = pathname.split("/").pop();
    base.appels.push(`${method} ${nom}`);
    if (base.panne) return new Response("", { status: 500 });
    if (nom === "djinn_chercher_produits") return Response.json(typeof produits === "function" ? produits(JSON.parse(body)) : produits);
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
