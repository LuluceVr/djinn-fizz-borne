/* Soirée à plusieurs : tours, votes, scores et podium. L'écran maître ne connaît que les prénoms : aucune carte. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const source = readFileSync(new URL("../public/soiree.js", import.meta.url), "utf8");
const Soiree = new Function(`${source}; return Soiree;`)();
function table(n, tours = 5) {
  const t = Soiree.nouvelle(Array.from({ length: n }, (_, i) => `J${i}`), tours);
  for (let i = 0; i < n; i++) Soiree.presence(t, i, true);
  return t;
}

test("de 3 à 6 joueurs : chacun joue 5 tours, à tour de rôle, puis la partie s'arrête seule", () => {
  for (const n of [3, 4, 5, 6]) {
    const t = table(n), premier = t.actif;
    for (let k = 0; k < n * 5; k++) {
      assert.equal(t.finie, false);
      assert.equal(t.actif, (premier + k) % n);
      Soiree.voter(t, k % 3);
    }
    assert.equal(t.finie, true);
    assert.ok(t.joueurs.every((j) => j.joues === 5));
  }
});

test("défi relevé 1 point, coup de cœur 2, esquivé 0 : l'esquive compte comme un tour", () => {
  const t = table(3);
  t.actif = 0;
  for (const p of [1, 2, 0]) Soiree.voter(t, p);
  assert.deepEqual(t.joueurs.map((j) => [j.points, j.joues]), [[1, 1], [2, 1], [0, 1]]);
  Soiree.annuler(t);
  assert.deepEqual([t.actif, t.joueurs[2].joues, t.votes.length], [2, 0, 2]);
});

test("annuler le tout dernier vote rouvre la partie", () => {
  const t = table(3, 1);
  for (let i = 0; i < 3; i++) Soiree.voter(t, 2);
  assert.equal(t.finie, true);
  Soiree.annuler(t);
  assert.equal(t.finie, false);
});

test("un joueur sans téléphone est sauté ; un retardataire entre dans la ronde et joue tous ses tours", () => {
  const t = Soiree.nouvelle(["A", "B", "C"], 2);
  Soiree.presence(t, 0, true);
  Soiree.presence(t, 1, false);
  Soiree.presence(t, 2, true);
  for (let i = 0; i < 3; i++) { assert.notEqual(t.actif, 1); Soiree.voter(t, 1); }
  Soiree.presence(t, 1, true);
  while (!t.finie) Soiree.voter(t, 1);
  assert.deepEqual(t.joueurs.map((j) => j.joues), [2, 2, 2]);
  const vide = Soiree.nouvelle(["A", "B", "C"], 2);
  for (let i = 0; i < 3; i++) Soiree.presence(vide, i, false);
  assert.equal(vide.finie, false); /* personne n'a scanné : pas de podium vide */
});

test("le joueur actif s'en va : la main passe, ses points restent au classement", () => {
  const t = table(3);
  t.actif = 0;
  Soiree.voter(t, 2);
  t.actif = 0;
  Soiree.presence(t, 0, false);
  assert.equal(t.actif, 1);
  assert.equal(Soiree.classement(t)[0].nom, "J0");
});

test("podium : les ex æquo partagent leur place, et la suivante est sautée", () => {
  const t = table(4);
  [3, 5, 5, 1].forEach((p, i) => { t.joueurs[i].points = p; });
  assert.deepEqual(Soiree.classement(t).map((j) => [j.nom, j.place]), [["J1", 1], ["J2", 1], ["J0", 3], ["J3", 4]]);
});

test("nouvelle partie : tours et scores à zéro, mêmes joueurs, mêmes mains, aucun appel au serveur", () => {
  const t = table(4);
  for (let i = 0; i < 7; i++) Soiree.voter(t, 2);
  t.joueurs[3].present = false;
  Soiree.recommencer(t);
  assert.deepEqual(t.joueurs.map(({ nom, present, points, joues }) => [nom, present, points, joues]), [["J0", true, 0, 0], ["J1", true, 0, 0], ["J2", true, 0, 0], ["J3", false, 0, 0]]);
  assert.deepEqual([t.votes.length, t.finie, t.tours], [0, false, 5]);
  assert.doesNotMatch(source, /fetch\(|\/api\//);
});

test("la partie se garde et se relit telle quelle dans la mémoire du téléphone", () => {
  const t = table(3);
  Soiree.voter(t, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(t)), t);
});
