/* Prépare une image avant l'envoi : réduction et conversion, pour un envoi rapide. Redessinée sur un canevas, elle perd aussi
   ses données EXIF, dont le lieu de la prise de vue. Le serveur refait tous les contrôles : rien ici ne compte pour la sécurité. */
const ImageAdmin = (() => {
  "use strict";
  const COTE = 2400, POIDS_MAX = 4 * 1024 * 1024;
  const TYPES = ["image/jpeg", "image/png", "image/webp"];
  const convertir = (toile, type, qualite) => new Promise((suite) => toile.toBlob(suite, type, qualite));

  /* Renvoie un Blob prêt à partir, ou lance une erreur à montrer telle quelle. « transparence » : costumes détourés. */
  async function preparer(fichier, { transparence = false } = {}) {
    if (!TYPES.includes(fichier.type)) throw new Error("Choisissez une photo JPEG, PNG ou WebP.");
    let image;
    try { image = await createImageBitmap(fichier); } catch { throw new Error("Cette image est abîmée ou illisible."); }
    const echelle = Math.min(1, COTE / Math.max(image.width, image.height));
    const toile = Object.assign(document.createElement("canvas"), { width: Math.round(image.width * echelle), height: Math.round(image.height * echelle) });
    toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
    image.close();
    let blob = await convertir(toile, "image/webp", 0.9);
    /* Safari ne sait pas écrire le WebP et rend un PNG : gardé pour un costume transparent, sinon remplacé par un JPEG */
    if (blob?.type !== "image/webp" && !transparence) blob = await convertir(toile, "image/jpeg", 0.9);
    if (!blob) throw new Error("Votre navigateur n'a pas pu préparer cette image.");
    if (blob.size > POIDS_MAX) throw new Error("Cette image reste trop lourde : 4 Mo au plus.");
    return blob;
  }
  return { preparer };
})();
