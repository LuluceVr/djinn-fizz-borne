/* Sons fabriqués par le navigateur, sans fichier ni service : cartes, tintement, tic-tac et gong. Coupés par défaut. */
((racine) => {
  "use strict";
  let ctx = null;
  let actif = false;

  function note(frequence, duree, volume, { type = "sine", retard = 0, attaque = 0.005 } = {}) {
    const t = ctx.currentTime + retard;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequence;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + attaque);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duree);
  }

  function froissement(retard) {
    const duree = 0.11, t = ctx.currentTime + retard;
    const bruit = ctx.createBuffer(1, ctx.sampleRate * duree, ctx.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const source = ctx.createBufferSource(), filtre = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = bruit;
    filtre.type = "bandpass";
    filtre.frequency.value = 3200;
    gain.gain.value = 0.3;
    source.connect(filtre).connect(gain).connect(ctx.destination);
    source.start(t);
  }

  const partitions = {
    cartes: () => [0, 0.09, 0.18, 0.27].forEach(froissement),
    tintement: () => [1568, 2093, 2637].forEach((f, i) => note(f, 0.9, 0.09, { retard: i * 0.07 })),
    /* « tension », de 0 à 1 dans les dernières secondes : le bip monte et se raccourcit */
    tic: (tension = 0) => note(1100 + 500 * tension, 0.05 - 0.015 * tension, 0.07 + 0.03 * tension, { type: "square" }),
    cran: () => note(620, 0.04, 0.05, { type: "triangle" }),
    gong: () => [98, 147, 233, 311].forEach((f, i) => note(f, 2.6 - i * 0.4, 0.22 / (i + 1), { attaque: 0.02 }))
  };

  racine.Sons = {
    get actif() { return actif; },
    /* À appeler depuis un toucher : les navigateurs refusent le son avant */
    activer(oui) {
      actif = oui;
      const Contexte = window.AudioContext || window.webkitAudioContext;
      if (!Contexte) return;
      if (oui) (ctx ||= new Contexte()).resume();
      else ctx?.suspend();
    },
    jouer(nom, valeur) { if (actif && ctx) partitions[nom](valeur); }
  };
})(globalThis);
