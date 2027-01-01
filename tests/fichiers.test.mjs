/* Syntaxe de tous les scripts, et fichiers que la page mobile garde hors ligne. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const racine = fileURLToPath(new URL("..", import.meta.url));
const scripts = ["public", "netlify/functions", "netlify/lib"].flatMap((d) => readdirSync(racine + d).filter((f) => /\.m?js$/.test(f)).map((f) => `${d}/${f}`));

test("chaque script se lit sans erreur de syntaxe", () => {
  assert.ok(scripts.length > 20);
  for (const f of scripts) execFileSync(process.execPath, ["--check", racine + f], { stdio: "pipe" });
});

test("les fichiers gardés hors ligne existent : un seul manquant empêcherait le jeu sans réseau", () => {
  const source = readFileSync(`${racine}public/main-hors-ligne.js`, "utf8");
  const fichiers = ["/main.html", ...[.../const FICHIERS = \[([^\]]+)\]/.exec(source)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1])];
  assert.ok(fichiers.length > 10);
  for (const f of fichiers) assert.ok(existsSync(`${racine}public${f}`), f);
});
