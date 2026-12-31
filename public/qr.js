/* QR codes aux couleurs du turban, les mêmes que sur la borne Personal Shopper : bronze doré, coins bleu pétrole,
   médaillon au centre. Correction H : jusqu'à 30 % du dessin peut manquer, le médaillon n'en couvre que 4 % environ. */
((racine) => {
  "use strict";

  const FINESSE = 2; /* 320 px à l'écran, dessinés en 640 pour rester nets */
  qrcode.stringToBytes = qrcode.stringToBytesFuncs["UTF-8"];

  const SOURCES = {
    animateur: "images/portrait-animateur.jpg",
    professeur: "images/portrait-professeur.jpg",
    voyant: "images/portrait-voyant.jpg",
    a2i: "images/a2i.svg"
  };
  const medaillons = {};
  const charger = (src) => {
    const image = Object.assign(new Image(), { src });
    return image.decode().then(() => image, () => null);
  };

  function dessiner(canvas, texte, { centre: sujet = "animateur", cote = 320, marge = 4, niveau = "H" } = {}) {
    const qr = qrcode(0, niveau);
    /* Tout en majuscules, une adresse tient dans un dessin bien moins dense. */
    qr.addData(texte, /^[0-9A-Z $%*+\-./:]+$/.test(texte) ? "Alphanumeric" : "Byte");
    qr.make();
    const n = qr.getModuleCount(), total = cote * FINESSE, pas = total / (n + marge * 2);
    canvas.width = canvas.height = total;
    const ctx = canvas.getContext("2d", { willReadFrequently: true }); /* dessiné par le processeur : la mémoire graphique reste libre */
    ctx.fillStyle = "#fffaf0";
    ctx.fillRect(0, 0, total, total);
    const bronze = ctx.createLinearGradient(0, 0, total, total);
    bronze.addColorStop(0, "#7d520c");
    bronze.addColorStop(0.5, "#573605");
    bronze.addColorStop(1, "#7d520c");
    const bord = (i) => Math.round((i + marge) * pas); /* arrondi : aucun filet clair entre deux modules */
    const coin = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (!qr.isDark(y, x)) continue;
        ctx.fillStyle = coin(x, y) ? "#0f4258" : bronze;
        ctx.fillRect(bord(x), bord(y), bord(x + 1) - bord(x), bord(y + 1) - bord(y));
      }
    }

    const centre = total / 2, rayon = (cote / 10) * FINESSE; /* médaillon de 64 px pour un QR code de 320 px */
    const disque = (r, couleur) => { ctx.beginPath(); ctx.arc(centre, centre, r, 0, Math.PI * 2); ctx.fillStyle = couleur; ctx.fill(); };
    const portrait = sujet !== "a2i";
    disque(rayon, "#fff");
    if (portrait) {
      const metal = ctx.createLinearGradient(centre - rayon, centre - rayon, centre + rayon, centre + rayon);
      [[0, "#fff0bd"], [0.45, "#cf9d3f"], [1, "#8a5f1f"]].forEach(([p, c]) => metal.addColorStop(p, c));
      disque(rayon - 1.7 * FINESSE, metal);
    }
    canvas.dataset.texte = texte;
    (medaillons[sujet] ||= charger(SOURCES[sujet])).then((image) => {
      if (!image || canvas.dataset.texte !== texte) return; /* le QR code a été remplacé ou effacé entre-temps */
      const interieur = rayon - (portrait ? 4.6 : 2 * (cote / 320)) * FINESSE;
      ctx.save();
      ctx.beginPath();
      ctx.arc(centre, centre, interieur, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(image, centre - interieur, centre - interieur, interieur * 2, interieur * 2);
      ctx.restore();
    });
  }

  function effacer(canvas) {
    delete canvas.dataset.texte;
    canvas.width = canvas.height = 1;
  }

  /* Signature des concepteurs. « /A2I » mène à leur page (netlify.toml). */
  const ADRESSE_A2I = `${location.origin}/a2i`.toUpperCase();
  const signer = (canvas) => dessiner(canvas, ADRESSE_A2I, { centre: "a2i", cote: 84, marge: 2, niveau: "Q" });

  racine.QR = { dessiner, effacer, signer, ADRESSE_A2I };
})(globalThis);
