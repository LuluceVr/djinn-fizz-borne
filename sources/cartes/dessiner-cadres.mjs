/* Dessine les cadres des cartes et leur dos (210 × 360, soit 7:12) dans public/images/cartes.
   À relancer après un changement : node sources/cartes/dessiner-cadres.mjs
   Format d'écran seulement, sans fond perdu : le gabarit d'impression (76 × 126 mm) sera un fichier à part. */
import { writeFile } from "node:fs/promises";

const L = 210, H = 360;
const n = (v) => +v.toFixed(2);

/* ================= MOTIFS ================= */
function etoile(x, y, r, creux = 0.26) {
  const points = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4, d = i % 2 ? r * creux : r;
    return `${n(x + d * Math.sin(a))} ${n(y - d * Math.cos(a))}`;
  });
  return `<path d="M${points.join("L")}Z"/>`;
}
const lune = (x, y, r, angle = 0) => `<path transform="translate(${x} ${y}) rotate(${angle}) scale(${n(r / 10)})" d="M3.500-9.400A10 10 0 1 0 3.500 9.400 8.200 8.200 0 1 1 3.500-9.400Z"/>`;
const eclair = (x, y, r, angle = 0) => `<path transform="translate(${x} ${y}) rotate(${angle}) scale(${n(r / 10)})" d="M2-10-6 1.500H-.5L-2.500 10 6-2.500H.8Z"/>`;
const point = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;

const COIN = `<g fill="none" stroke-width="1.500" stroke-linecap="round"><path d="M4 96V4h92M12 88V12h76M12 46V12h34M12 12c24 0 38 12 38 34M12 12c0 24 12 38 34 38M22 22c18 2 28 12 30 30-18-2-28-12-30-30ZM46 12c0 12 6 20 18 24M12 46c12 0 20 6 24 18M72 12c-8 4-12 10-12 20 10-2 16-8 18-18M12 72c4-8 10-12 20-12-2 10-8 16-18 18"/></g><circle cx="12" cy="12" r="3"/>`;
const quatreCoins = (motif) => [[0, 0, 1, 1], [L, 0, -1, 1], [L, H, -1, -1], [0, H, 1, -1]]
  .map(([x, y, sx, sy]) => `<g transform="translate(${x} ${y}) scale(${sx} ${sy})"><g transform="translate(13 13) scale(.4)">${COIN}</g>${motif}</g>`).join("");

const filets = `<g fill="none"><rect x="4" y="4" width="202" height="352" rx="13" stroke-width="1.400"/><rect x="8.500" y="8.500" width="193" height="343" rx="9.500" stroke-width=".7" opacity=".75"/><rect x="13" y="13" width="184" height="334" rx="6" stroke-width=".5" opacity=".4"/></g>`;
/* Un motif posé à cheval sur les filets, de chaque côté : un disque sombre les interrompt dessous */
const flancs = (fond, dessin) => [[8.5, 1], [L - 8.5, -1]]
  .map(([x, sens]) => `<g transform="translate(${x} ${H / 2}) scale(${sens} 1)"><rect x="-5.500" y="-30" width="11" height="60" fill="${fond}" stroke="none"/>${dessin}</g>`).join("");

const document = (or, corps) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L} ${H}"><g fill="${or}" stroke="${or}" stroke-width=".8" stroke-linejoin="round">${corps}</g></svg>\n`;

/* ================= TROIS INTENSITÉS ================= */
const NIVEAUX = {
  /* Étoiles fines et constellations */
  tendre: {
    or: "#f3d98b", fond: "#181030",
    coin: `<g stroke="none">${etoile(58, 24, 3.4)}${etoile(24, 58, 3.4)}${point(68, 20, 0.8)}${point(20, 68, 0.8)}</g>`,
    flanc: `<g stroke="none">${etoile(0, 0, 8, 0.2)}${etoile(0, -19, 4)}${etoile(0, 19, 4)}${point(0, -28, 0.9)}${point(0, 28, 0.9)}</g>`,
    filigrane: `<g fill="none" stroke-width=".7"><path d="M52 176 88 152 126 178 164 158M88 152 104 226 126 178M104 226 66 262M104 226 150 268" stroke-dasharray="1.500 3"/></g><g stroke="none">${[[52, 176, 5], [88, 152, 7], [126, 178, 9], [164, 158, 5], [104, 226, 12], [66, 262, 5], [150, 268, 7]].map(([x, y, r]) => etoile(x, y, r, 0.2)).join("")}</g>`
  },
  /* Phases de la lune */
  complice: {
    or: "#e7b85b", fond: "#1f0f2c",
    coin: `<g stroke="none">${lune(60, 23, 4, 20)}${lune(23, 60, 4, 70)}${point(70, 20, 0.8)}${point(20, 70, 0.8)}</g>`,
    flanc: `<g stroke="none">${lune(1.4, 0, 7.5)}${lune(1, -19, 4.2, 180)}${lune(1, 19, 4.2, 180)}${etoile(0, -28.5, 1.8)}${etoile(0, 28.5, 1.8)}</g>`,
    filigrane: `<g stroke="none">${lune(104, 212, 58, 24)}</g><g fill="none" stroke-width=".7"><circle cx="104" cy="212" r="68" stroke-dasharray="1 4"/><circle cx="104" cy="212" r="74"/></g>`
  },
  /* Éclairs célestes et rayons */
  audacieux: {
    or: "#ffd47a", fond: "#260f22",
    coin: `<g stroke="none">${eclair(61, 24, 6.4, 68)}${eclair(24, 61, 6.4, 22)}${etoile(74, 20, 2)}${etoile(20, 74, 2)}</g>`,
    flanc: `<g stroke="none">${eclair(0, 0, 10.5)}${eclair(0, -21, 5.6)}${eclair(0, 21, 5.6)}</g><path d="M0-30v3M0 27v3" fill="none"/>`,
    filigrane: `<g stroke="none">${eclair(105, 212, 62)}</g><g fill="none" stroke-width=".9">${Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12, r = i % 2 ? 84 : 96; return `<path d="M${n(105 + 70 * Math.sin(a))} ${n(212 - 70 * Math.cos(a))}L${n(105 + r * Math.sin(a) * 0.9)} ${n(212 - r * Math.cos(a))}"/>`; }).join("")}</g>`
  }
};

/* ================= DOS ================= */
function dos(motifs) {
  const c = (r, plus = "") => `<circle cx="105" cy="180" r="${r}" ${plus}/>`;
  const graduations = Array.from({ length: 72 }, (_, i) => {
    const a = (i * Math.PI) / 36, r = i % 6 ? 80 : 76;
    return `M${n(105 + 84 * Math.sin(a))} ${n(180 - 84 * Math.cos(a))}L${n(105 + r * Math.sin(a))} ${n(180 - r * Math.cos(a))}`;
  }).join("");
  const rose = Array.from({ length: 16 }, (_, i) => {
    const a = (i * Math.PI) / 8, r = i % 2 ? 38 : i % 4 ? 56 : 72;
    return `${n(105 + r * Math.sin(a))} ${n(180 - r * Math.cos(a))}`;
  }).join("L");
  return `${filets}<g opacity=".85">${quatreCoins("")}</g>
<g fill="none" stroke-width=".7">${c(88)}${c(84)}${c(73, 'stroke-width=".4"')}${c(60, 'stroke-dasharray="1 4" stroke-width="1.200"')}${c(47, 'stroke-width=".4"')}<path d="${graduations}"/><path d="M${rose}Z"/><ellipse cx="105" cy="180" rx="73" ry="30" transform="rotate(-28 105 180)" opacity=".5"/><ellipse cx="105" cy="180" rx="73" ry="30" transform="rotate(28 105 180)" opacity=".5"/></g>
<circle cx="105" cy="180" r="37" fill="#0d0a1a"/><circle cx="105" cy="180" r="34.500" fill="none" stroke-width="1.400"/>
<g stroke="none">${motifs}</g>`;
}

/* Dos de carte : tête-bêche, il se lit dans les deux sens. Coffret : le bas reste libre pour le nom du jeu. */
const hautDos = `${etoile(105, 80, 5)}${lune(38, 96, 5, 20)}${lune(172, 96, 5, 160)}${[[30, 130], [180, 130], [76, 84], [134, 84]].map(([x, y]) => point(x, y, 0.9)).join("")}`;
const vers = (nom) => new URL(`../../public/images/cartes/${nom}.svg`, import.meta.url);
for (const [nom, { or, fond, coin, flanc, filigrane }] of Object.entries(NIVEAUX)) {
  await writeFile(vers(nom), document(or, `<g opacity=".09">${filigrane}</g>${filets}${quatreCoins(coin)}${flancs(fond, flanc)}`));
}
await writeFile(vers("dos"), document("#d4af37", dos(`${hautDos}<g transform="rotate(180 105 180)">${hautDos}</g>`)));
await writeFile(vers("coffret"), document("#d4af37", dos(hautDos)));
