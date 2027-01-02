/* ================= ÉTAT GLOBAL ================= */
let currentPersona = "animateur";
let chatHistory = [];
let boutiquePosters = []; /* dossier affiches/ */
let postersList = []; /* les mêmes, plus celles ajoutées par le client en cours */
let selectedPoster = null;
let capturedSelfieBase64 = null;
let majeur = false;
/* Change à chaque client : une réponse demandée par le précédent n'est jamais montrée au suivant */
let visite = 0;
let generation = null; /* permet d'abandonner la création d'affiche en cours */
let mediaStream = null;
let currentAudio = null;
let mouthTimer = null;
let mouthStopTimer = null;
let mouthFrame = null;
let progressTimer = null;

const VOICE_KEY = "djinn_fizz_voice_v1";

/* ================= IMAGES PAR PERSONA ================= */
const personaSprites = {
  animateur: {
    closed: "images/djinn-1-ferme.webp",
    open: "images/djinn-1-ouvert.webp"
  },
  professeur: {
    closed: "images/djinn-2-ferme.webp",
    open: "images/djinn-2-ouvert.webp"
  },
  voyant: {
    closed: "images/djinn-3-ferme.webp",
    open: "images/djinn-3-ouvert.webp"
  }
};
personaSprites.jeux = personaSprites.animateur; /* l'Animateur mène aussi les jeux */
const SPRITES_ORIGINE = structuredClone(personaSprites);

/* Préchargement des sprites pour éviter tout clignotement */
/* Références conservées : sinon le navigateur peut libérer les images et la bouche prend du retard */
const preloadedSprites = [];
Object.values(personaSprites).forEach(({ closed, open }) => {
  [closed, open].forEach((src) => {
    const img = new Image();
    img.src = src;
    preloadedSprites.push(img);
  });
});

/* ================= RÉFÉRENCES DOM ================= */
const djinnImg = document.getElementById("djinn-img");
const speechBubble = document.getElementById("speech-bubble");
const personaRole = document.getElementById("persona-role");

const modeBtns = document.querySelectorAll(".tab");
const panels = {
  animateur: document.getElementById("panel-animateur"),
  jeux: document.getElementById("panel-jeux"),
  professeur: document.getElementById("panel-professeur"),
  voyant: document.getElementById("panel-voyant")
};

const porte18 = document.getElementById("porte-18");
const stepPosters = document.getElementById("step-posters");
const stepSelfie = document.getElementById("step-selfie");
const stepResult = document.getElementById("step-result");

const postersGrid = document.getElementById("posters-grid");
const btnAddPoster = document.getElementById("btn-add-poster");
const inputAddPoster = document.getElementById("input-add-poster");

const webcamVideo = document.getElementById("webcam-video");
const selfiePreviewImg = document.getElementById("selfie-preview-img");
const cameraFallback = document.getElementById("camera-fallback");
const cameraAttente = document.getElementById("camera-attente");
const cameraMessage = document.getElementById("camera-message");
const cameraOpenTab = document.getElementById("camera-open-tab");
const cameraRetry = document.getElementById("camera-retry");
const captureCanvas = document.getElementById("capture-canvas");

const captureControls = document.getElementById("capture-controls");
const validateControls = document.getElementById("validate-controls");
const btnBackPosters = document.getElementById("btn-back-posters");
const btnImportPhoto = document.getElementById("btn-import-photo");
const inputSelfieFile = document.getElementById("input-selfie-file");
const btnCapturePhoto = document.getElementById("btn-capture-photo");
const btnRetakePhoto = document.getElementById("btn-retake-photo");
const btnGenerateSwap = document.getElementById("btn-generate-swap");

const accord = document.getElementById("accord");
const cachets = document.getElementById("cachets");

const magicLoader = document.getElementById("magic-loader");
const magicProgressCircle = document.getElementById("magic-progress-circle");
const magicPercent = document.getElementById("magic-percent");
const magicStepText = document.getElementById("magic-step-text");

const resultImg = document.getElementById("result-img");
const resultPosterTrigger = document.getElementById("result-poster-trigger");
const qrBox = document.getElementById("qr-box");
const qrPhoto = document.getElementById("qr-photo");
const btnAnotherPoster = document.getElementById("btn-another-poster");

const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const btnCloseLightbox = document.getElementById("btn-close-lightbox");

const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const btnNextClient = document.getElementById("btn-next-client");
const btnVoice = document.getElementById("btn-voice");

/* ================= BULLE DU DJINN ================= */
/* Le texte vient aussi de l'IA et des noms de fichiers : il est échappé, seul **gras** est mis en forme */
let bulle = ""; /* phrase française du code, ou réponse de l'IA telle quelle */
function ecrireBulle(texte, suite = false) { /* « suite » : la même réponse, avec quelques mots de plus */
  const lecture = suite ? speechBubble.scrollTop : 0;
  bulle = texte;
  speechBubble.textContent = "";
  /* L'invitation « Ask me in your language » n'accompagne que les mots d'accueil */
  speechBubble.parentElement.classList.toggle("bienvenue", Object.values(personaConfig).some((p) => p.welcome === texte));
  typo(tr(texte)).split(/\*\*(.+?)\*\*/).forEach((morceau, i) => {
    speechBubble.append(i % 2 ? Object.assign(document.createElement("strong"), { textContent: morceau }) : morceau);
  });
  speechBubble.scrollTop = lecture;
}

/* ================= EXPRESSIONS FORTE DU DJINN (PAR PERSONA) ================= */
/* Noms de fichiers exacts du listing du dossier images/ */
const personaExpressions = {
  animateur: {
    reflexion: "images/djinn-1-reflexion.webp",
    clindoeil: "images/djinn-1-clindoeil.webp"
  },
  professeur: {
    reflexion: "images/djinn-2-reflexion.webp",
    clindoeil: "images/djinn-2-clindoeil.webp"
  },
  voyant: {
    reflexion: "images/djinn-3-reflexion.webp",
    clindoeil: "images/djinn-3-clindoeil.webp"
  }
};
personaExpressions.jeux = personaExpressions.animateur;

/* L'expression « Émerveillé » n'existe que pour le persona 1 (djinn-1-emerveille.webp) */
const EMERVEILLE_SPRITE = "images/djinn-1-emerveille.webp";

function currentClosedSprite() {
  return (personaSprites[currentPersona] || personaSprites.animateur).closed;
}

function currentExpressionSprite(key) {
  const costume = costumes[currentPersona === "jeux" ? "animateur" : currentPersona];
  if (costume) return costume[key];
  if (key === "emerveille") return EMERVEILLE_SPRITE;
  const exprs = personaExpressions[currentPersona] || personaExpressions.animateur;
  return exprs[key];
}

/* Préchargement des expressions (les images manquantes seront ignorées via le repli onerror) */
Object.values(personaExpressions).forEach((exprs) => {
  Object.values(exprs).forEach((src) => {
    const img = new Image();
    img.src = src;
  });
});
const preloadEmerveille = new Image();
preloadEmerveille.src = EMERVEILLE_SPRITE;

const avatarWrapper = document.getElementById("avatar-wrapper");
let expressionTimer = null;
let pendingWink = false;

/* ================= COSTUMES DU JOUR (/admin) ================= */
/* { animateur: { ferme, ouvert, reflexion, clindoeil, emerveille }, … } : le serveur choisit selon la saison. Un personnage
   absent garde ses images d'origine ; une pose manquante est déjà remplacée par la pose fermée du même costume. */
let costumes = {};
function habiller(recus = {}) {
  if (JSON.stringify(recus) === JSON.stringify(costumes)) return;
  costumes = structuredClone(recus);
  for (const nom of ["animateur", "professeur", "voyant"]) {
    const c = costumes[nom];
    Object.assign(personaSprites[nom], c ? { closed: c.ferme, open: c.ouvert } : SPRITES_ORIGINE[nom]); /* « jeux » partage celui de l'Animateur */
    for (const src of new Set(c ? Object.values(c) : [])) preloadedSprites.push(Object.assign(new Image(), { src }));
  }
  if (!mouthTimer && !mouthFrame && !expressionTimer) djinnImg.src = currentClosedSprite();
}

/* Repli automatique : si une image est manquante, on retombe sur le sprite fermé du persona actif */
djinnImg.addEventListener("error", () => {
  const nom = currentPersona === "jeux" ? "animateur" : currentPersona;
  if (costumes[nom] && djinnImg.src === new URL(costumes[nom].ferme, location.href).href) { /* le costume lui-même manque */
    delete costumes[nom];
    Object.assign(personaSprites[nom], SPRITES_ORIGINE[nom]);
  }
  const fallback = currentClosedSprite();
  const fallbackAbsolute = new URL(fallback, window.location.href).href;
  if (djinnImg.src !== fallback && djinnImg.src !== fallbackAbsolute) {
    djinnImg.src = fallback;
  }
});

/* ================= GESTION DES ÉTATS DE L'AVATAR (.avatar-wrapper) ================= */
function setAvatarState(state) {
  avatarWrapper.classList.remove("state-idle", "state-listening", "state-bounce");
  avatarWrapper.classList.add(state || "state-idle");
}

/* Effet « réflexion » : aura pulsée + perles de pensée pendant l'attente */
function setThinking(on) {
  if (on) {
    avatarWrapper.classList.add("state-thinking");
  } else {
    avatarWrapper.classList.remove("state-thinking");
  }
}

function triggerAvatarBounce() {
  avatarWrapper.classList.remove("state-bounce");
  void avatarWrapper.offsetWidth; /* reflow pour relancer l'animation */
  avatarWrapper.classList.add("state-bounce");
  setTimeout(() => {
    if (!avatarWrapper.classList.contains("state-listening")) {
      avatarWrapper.classList.remove("state-bounce");
      setAvatarState("state-idle");
    }
  }, 600);
}

/* Affiche une expression forte pendant durationMs, avec rebond dynamique si pop = true */
function showExpression(key, durationMs, pop = false) {
  if (expressionTimer) {
    clearTimeout(expressionTimer);
    expressionTimer = null;
  }
  djinnImg.src = currentExpressionSprite(key);
  if (pop) {
    avatarWrapper.classList.remove("expr-pop");
    void avatarWrapper.offsetWidth;
    avatarWrapper.classList.add("expr-pop");
    triggerAvatarBounce();
  }
  expressionTimer = setTimeout(() => {
    expressionTimer = null;
    avatarWrapper.classList.remove("expr-pop");
    djinnImg.src = currentClosedSprite();
  }, durationMs);
}

/* Annule toute expression en cours et revient au sprite fermé */
function clearExpression() {
  if (expressionTimer) {
    clearTimeout(expressionTimer);
    expressionTimer = null;
  }
  avatarWrapper.classList.remove("expr-pop");
  djinnImg.src = currentClosedSprite();
}

/* ================= ANIMATION BOUCHE & AUDIO DJINN ================= */
const MOUTH_STEP = 0.02; /* analyse de la voix par pas de 20 ms */
const MOUTH_LEAD = 0.03; /* légère avance, pour compenser l'affichage de l'image */

/* Arrête tout mouvement de bouche, y compris les minuteurs d'une réplique précédente */
function haltMouth() {
  clearInterval(mouthTimer);
  clearTimeout(mouthStopTimer);
  cancelAnimationFrame(mouthFrame);
  mouthTimer = mouthStopTimer = mouthFrame = null;
  djinnImg.classList.remove("speaking");
}

function startMouthAnimation() {
  haltMouth();
  clearExpression();
  djinnImg.classList.add("speaking");
  let isOpen = false;
  const sprites = personaSprites[currentPersona] || personaSprites.animateur;
  mouthTimer = setInterval(() => {
    isOpen = !isOpen;
    djinnImg.src = isOpen ? sprites.open : sprites.closed;
  }, 170);
}

/* Analyse le volume de la voix : bouche ouverte sur les syllabes, fermée entre elles et pendant les pauses */
async function buildMouthCues(audioBase64) {
  const bytes = Uint8Array.from(atob(audioBase64), (c) => c.charCodeAt(0));
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const buffer = await new OfflineCtx(1, 1, 24000).decodeAudioData(bytes.buffer);
  const samples = buffer.getChannelData(0);
  const size = Math.round(buffer.sampleRate * MOUTH_STEP);

  const levels = [];
  for (let i = 0; i < samples.length; i += size) {
    const end = Math.min(i + size, samples.length);
    let sum = 0;
    for (let j = i; j < end; j++) sum += samples[j] * samples[j];
    levels.push(Math.sqrt(sum / (end - i)));
  }

  const average = (list, center, radius) => {
    const part = list.slice(Math.max(0, center - radius), center + radius + 1);
    return part.reduce((total, v) => total + v, 0) / part.length;
  };
  const smooth = levels.map((_, i) => average(levels, i, 1));
  const loud = [...levels].sort((x, y) => x - y)[Math.floor(levels.length * 0.95)] || 0;
  const silence = loud * 0.12;
  const cues = smooth.map((v, i) => v > silence && v >= average(smooth, i, 7) * 0.95);

  /* Supprime les battements de moins de 60 ms, qui feraient clignoter l'image */
  for (let start = 0; start < cues.length; ) {
    let end = start + 1;
    while (end < cues.length && cues[end] === cues[start]) end++;
    if (start > 0 && end - start < 3) cues.fill(cues[start - 1], start, end);
    start = end;
  }
  return cues;
}

/* Suit la position réelle de lecture : la bouche reste calée même si le son démarre en retard ou se met en pause */
function followVoice(audio, cues) {
  haltMouth();
  clearExpression();
  djinnImg.classList.add("speaking");
  const sprites = personaSprites[currentPersona] || personaSprites.animateur;
  let wasOpen = false;
  const tick = () => {
    const isOpen = !audio.paused && !!cues[Math.floor((audio.currentTime + MOUTH_LEAD) / MOUTH_STEP)];
    if (isOpen !== wasOpen) {
      djinnImg.src = isOpen ? sprites.open : sprites.closed;
      wasOpen = isOpen;
    }
    mouthFrame = requestAnimationFrame(tick);
  };
  tick();
}

function stopMouthAnimation() {
  haltMouth();
  const sprites = personaSprites[currentPersona] || personaSprites.animateur;
  djinnImg.src = sprites.closed;
  /* Clin d'œil complice en fin de réplique du tchat */
  if (pendingWink) {
    pendingWink = false;
    showExpression("clindoeil", 1500, true);
  }
}

/* ================= VOIX À LA DEMANDE ================= */
/* La voix est payante : désactivée par défaut, le choix est mémorisé sur cette tablette */
let voiceEnabled = false;
try {
  voiceEnabled = localStorage.getItem(VOICE_KEY) === "on";
} catch { /* stockage bloqué : la voix reste désactivée */ }

function renderVoiceButton() {
  btnVoice.setAttribute("aria-checked", String(voiceEnabled));
  btnVoice.querySelector("use").setAttribute("href", voiceEnabled ? "#ico-voix-oui" : "#ico-voix-non");
  ecrire(btnVoice.querySelector("span"), voiceEnabled ? "Voix : oui" : "Voix : non");
}

btnVoice.addEventListener("click", () => {
  voiceEnabled = !voiceEnabled;
  renderVoiceButton();
  try {
    localStorage.setItem(VOICE_KEY, voiceEnabled ? "on" : "off");
  } catch { /* stockage bloqué : le choix vaut jusqu'au rechargement */ }

  if (!voiceEnabled && currentAudio) {
    currentAudio.pause();
    currentAudio = null;
    stopMouthAnimation();
  }
});
renderVoiceButton();

/* « bulle » : autre texte à afficher, quand la réplique lue est écrite ailleurs (carte d'horoscope) */
async function speakText(text, audioBase64 = null, bulle = text) {
  ecrireBulle(bulle);
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }

  if (!audioBase64 || !voiceEnabled) {
    startMouthAnimation();
    const duration = Math.min(3500, Math.max(1200, text.length * 45));
    mouthStopTimer = setTimeout(stopMouthAnimation, duration);
    return;
  }

  const audio = new Audio(`data:audio/mp3;base64,${audioBase64}`);
  currentAudio = audio;
  let cues = null;
  try {
    cues = await buildMouthCues(audioBase64);
  } catch (err) {
    console.warn("Analyse de la voix impossible, animation simple :", err);
  }
  if (currentAudio !== audio) return; /* une autre action a pris le relais pendant l'analyse */

  const finish = () => {
    if (currentAudio === audio) stopMouthAnimation();
  };
  audio.onplaying = () => {
    if (currentAudio !== audio) return;
    if (cues) followVoice(audio, cues);
    else startMouthAnimation();
  };
  audio.onended = finish;
  audio.onerror = finish;
  audio.play().catch(finish);
}

/* ================= CHARGEMENT DYNAMIQUE DES AFFICHES ================= */
async function loadPosters() {
  let serverPosters = [];
  try {
    const res = await fetch("/api/list-affiches");
    if (res.ok) {
      serverPosters = await res.json();
    }
  } catch (err) {
    console.error("Erreur chargement /api/list-affiches :", err);
  }

  boutiquePosters = serverPosters;
  postersList = [...boutiquePosters];
  if (majeur) renderPosters();
}

function renderPosters() {
  postersGrid.textContent = "";
  if (!postersList.length) {
    postersGrid.append(ecrire(Object.assign(document.createElement("p"), { className: "posters-vide muted" }),
      "Aucune affiche pour l'instant. Ajoutez la vôtre avec le bouton ci-dessus."));
    return;
  }

  postersList.forEach((poster) => {
    const card = Object.assign(document.createElement("button"), { type: "button", className: "poster-card" });
    card.classList.toggle("selected", selectedPoster?.src === poster.src);
    card.append(
      Object.assign(document.createElement("img"), { loading: "lazy", alt: "", src: poster.src }),
      /^Réf\. /.test(poster.title) ? ecrire(document.createElement("span"), "Réf. {n}", { n: poster.title.slice(5) }) : ecrire(document.createElement("span"), poster.title)
    );
    card.addEventListener("click", () => selectPoster(poster));
    postersGrid.append(card);
  });
}

function selectPoster(poster) {
  selectedPoster = poster;
  triggerAvatarBounce(); /* rebond à l'action */
  openSelfieStep();
  speakText("Excellent choix ! Donnez-moi votre accord, puis prenez la pose.");
}

/* ================= PORTE 18+ (STUDIO ET JEUX) ================= */
function ouvrirPortes(ouvert) {
  majeur = ouvert;
  Jeux.ouvrir(ouvert);
  porte18.classList.toggle("hidden", ouvert);
  stepPosters.classList.toggle("hidden", !ouvert);
  if (ouvert) renderPosters();
  else postersGrid.textContent = "";
}

document.getElementById("btn-majeur").addEventListener("click", () => {
  ouvrirPortes(true);
  speakText("Entrez, entrez ! Choisissez l'affiche dont vous serez la vedette.");
});
["btn-mineur", "btn-mineur-jeux"].forEach((id) => document.getElementById(id).addEventListener("click", () => {
  speakText("Merci de votre franchise ! Cet espace est réservé aux adultes : à dans quelques années.");
}));

/* Affiche ajoutée par le client : gardée jusqu'au client suivant, jamais enregistrée sur la tablette */
btnAddPoster.addEventListener("click", () => inputAddPoster.click());
inputAddPoster.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  const visiteEnCours = visite;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      if (visite !== visiteEnCours) return;
      const canvas = document.createElement("canvas");
      const maxDim = 900;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.85);

      const newPoster = { title: "Votre affiche", src: compressedDataUrl };
      postersList.unshift(newPoster);
      renderPosters();
      selectPoster(newPoster);
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  inputAddPoster.value = "";
});

/* ================= GESTION CAMÉRA & VALIDATION SELFIE ================= */
let essaiCamera = 0;

async function startCamera() {
  capturedSelfieBase64 = null;
  selfiePreviewImg.classList.add("hidden");
  selfiePreviewImg.removeAttribute("src");
  cameraFallback.classList.add("hidden");
  btnCapturePhoto.disabled = true;

  /* Sans accord, la caméra reste éteinte et l'import fermé */
  cameraAttente.classList.toggle("hidden", accord.checked);
  webcamVideo.classList.toggle("hidden", !accord.checked);
  btnImportPhoto.disabled = !accord.checked;

  captureControls.classList.remove("hidden");
  validateControls.classList.add("hidden");
  stopCamera();
  if (!accord.checked) return;

  const essai = ++essaiCamera;
  try {
    const flux = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
      audio: false
    });
    if (essai !== essaiCamera) { /* écran quitté ou accord retiré pendant l'allumage */
      flux.getTracks().forEach((t) => t.stop());
      return;
    }
    mediaStream = flux;
    webcamVideo.srcObject = mediaStream; /* le bouton s'active à la première image : « loadeddata » */
  } catch (err) {
    if (essai !== essaiCamera) return;
    console.warn("Caméra indisponible :", err);
    webcamVideo.classList.add("hidden");
    showCameraProblem(err);
    btnCapturePhoto.disabled = true;
  }
}

/* Explique pourquoi la caméra ne démarre pas et propose l'action qui débloque la situation */
function showCameraProblem(err) {
  const refused = err.name === "NotAllowedError";
  /* Dans un cadre intégré (aperçu Netlify, par exemple), le navigateur peut interdire la caméra */
  const embedded = refused && window.self !== window.top;
  let message = "Caméra indisponible. Réessayez ou importez une photo.";
  if (embedded) message = "La caméra est bloquée dans cet aperçu intégré.";
  else if (refused) message = "Accès refusé. Autorisez la caméra pour ce site dans votre navigateur, puis réessayez.";
  else if (err.name === "NotFoundError") message = "Aucune caméra détectée. Branchez-en une ou importez une photo.";
  else if (err.name === "NotReadableError") message = "La caméra est déjà utilisée par une autre application. Fermez-la, puis réessayez.";

  ecrire(cameraMessage, message);
  cameraOpenTab.href = window.location.href;
  cameraOpenTab.classList.toggle("hidden", !embedded);
  cameraRetry.classList.toggle("hidden", embedded);
  cameraFallback.classList.remove("hidden");
}

webcamVideo.addEventListener("loadeddata", () => {
  if (mediaStream) btnCapturePhoto.disabled = false;
});
cameraRetry.addEventListener("click", startCamera);
accord.addEventListener("change", startCamera);

function stopCamera() {
  essaiCamera++;
  webcamVideo.srcObject = null;
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
}

function openSelfieStep() {
  stepPosters.classList.add("hidden");
  stepResult.classList.add("hidden");
  stepSelfie.classList.remove("hidden");
  accord.checked = false; /* redemandé pour chaque photo */
  startCamera();
}

function showSelfiePreview(base64DataUrl) {
  capturedSelfieBase64 = base64DataUrl;
  stopCamera();
  webcamVideo.classList.add("hidden");
  cameraFallback.classList.add("hidden");

  selfiePreviewImg.src = base64DataUrl;
  selfiePreviewImg.classList.remove("hidden");

  captureControls.classList.add("hidden");
  validateControls.classList.remove("hidden");

  /* Clin d'œil complice dès la capture ou l'import du selfie */
  showExpression("clindoeil", 1500, true);
}

btnCapturePhoto.addEventListener("click", () => {
  if (!webcamVideo.videoWidth) return;
  const w = webcamVideo.videoWidth;
  const h = webcamVideo.videoHeight;
  captureCanvas.width = w;
  captureCanvas.height = h;
  const ctx = captureCanvas.getContext("2d");
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(webcamVideo, 0, 0, w, h);
  const dataUrl = captureCanvas.toDataURL("image/jpeg", 0.9);
  showSelfiePreview(dataUrl);
});

btnImportPhoto.addEventListener("click", () => inputSelfieFile.click());
inputSelfieFile.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const visiteEnCours = visite;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      if (visite !== visiteEnCours || !accord.checked) return;
      const maxDim = 900;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      captureCanvas.width = w;
      captureCanvas.height = h;
      captureCanvas.getContext("2d").drawImage(img, 0, 0, w, h);
      showSelfiePreview(captureCanvas.toDataURL("image/jpeg", 0.9));
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
  inputSelfieFile.value = "";
});

btnRetakePhoto.addEventListener("click", () => {
  startCamera();
});

btnBackPosters.addEventListener("click", () => {
  stopCamera();
  oublierSelfie();
  stepSelfie.classList.add("hidden");
  stepPosters.classList.remove("hidden");
});

/* ================= ANNEAU MAGIQUE LUMINEUX & GÉNÉRATION ================= */
function startMagicProgress() {
  magicLoader.classList.remove("hidden");
  validateControls.classList.add("hidden");

  const circumference = 326.7;
  let percent = 0;
  const steps = [
    { limit: 25, label: "Analyse des traits du visage..." },
    { limit: 55, label: "Fusion magique sur l'affiche..." },
    { limit: 85, label: "Retouche lumière et couleurs..." },
    { limit: 96, label: "Finalisation du chef-d'œuvre..." }
  ];

  function updateUI(p) {
    magicPercent.textContent = `${Math.round(p)}%`;
    const offset = circumference - (p / 100) * circumference;
    magicProgressCircle.style.strokeDashoffset = offset;
    const currentStep = steps.find((s) => p <= s.limit) || steps[steps.length - 1];
    ecrire(magicStepText, currentStep.label);
  }

  updateUI(0);
  progressTimer = setInterval(() => {
    if (percent < 95) {
      percent += Math.max(0.05, (96 - percent) * 0.02);
      updateUI(percent);
    }
  }, 220);
}

function stopMagicProgress(success = true) {
  if (progressTimer) {
    clearInterval(progressTimer);
    progressTimer = null;
  }
  if (success) {
    magicPercent.textContent = "100%";
    magicProgressCircle.style.strokeDashoffset = 0;
    ecrire(magicStepText, "Et voilà le résultat !");
  }
  setTimeout(() => {
    magicLoader.classList.add("hidden");
  }, 350);
}

/* Vient aux nouvelles jusqu'à l'affiche. 20 s d'ordinaire, davantage quand le service se réveille. */
const ATTENTE_MAX_MS = 180000;

async function attendreAffiche(numero, personnage, signal) {
  const adresse = `/api/affiche?${new URLSearchParams({ numero, personnage })}`;
  const fin = Date.now() + ATTENTE_MAX_MS;
  while (Date.now() < fin) {
    await new Promise((suite) => setTimeout(suite, 2000));
    signal.throwIfAborted();
    const data = await fetch(adresse, { signal }).then((res) => res.json()).catch((err) => {
      if (signal.aborted) throw err;
      return {}; /* coupure passagère : on redemande */
    });
    if (data.etat === "prete") return data;
    if (data.etat === "echec") throw new Error("Le service n'a pas pu créer l'affiche.");
  }
  throw new Error("Le service met trop de temps à répondre.");
}

btnGenerateSwap.addEventListener("click", async () => {
  if (!capturedSelfieBase64 || !selectedPoster) return;
  if (!accord.checked) {
    speakText("Il me faut votre accord avant de lancer la magie : cochez la case dorée.");
    return;
  }
  const visiteEnCours = visite;
  const personnage = cachets.querySelector(":checked").value;
  generation = new AbortController();

  startMagicProgress();
  ecrireBulle("Abracadabra ! Je vous propulse en haut de l'affiche, patientez quelques secondes...");
  /* Expression « Réflexion » pendant toute la durée de génération */
  pendingWink = false;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  haltMouth();
  clearExpression();
  djinnImg.src = currentExpressionSprite("reflexion");
  setThinking(true); /* aura pulsée + perles de pensée pendant la génération /api/faceswap */

  try {
    const res = await fetch("/api/faceswap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: generation.signal,
      body: JSON.stringify({
        selfieBase64: capturedSelfieBase64,
        targetUrl: selectedPoster.src,
        personnage,
        majeur,
        consentement: accord.checked
      })
    });

    const demande = await res.json();
    if (!res.ok || !demande.numero) throw new Error(demande.error || "Demande refusée.");
    const data = await attendreAffiche(demande.numero, personnage, generation.signal);
    if (visite !== visiteEnCours) return;
    stopMagicProgress(true);
    setThinking(false); /* l'affiche générée est arrivée : fin de l'effet réflexion */
    setTimeout(() => {
      if (visite !== visiteEnCours) return;
      oublierSelfie(); /* l'original n'a plus d'utilité */
      stepSelfie.classList.add("hidden");
      stepResult.classList.remove("hidden");

      resultImg.src = data.imageBase64;
      lightboxImg.src = data.imageBase64;

      if (data.lien) QR.dessiner(qrPhoto, location.origin + data.lien, { centre: personnage });
      qrBox.classList.toggle("hidden", !data.lien);

      /* Expression « Émerveillé » 3 s avec rebond dynamique à l'apparition du résultat */
      clearExpression();
      showExpression("emerveille", 3000, true);
      /* Bulle sans animation de bouche, pour ne pas écraser l'expression pendant 3 s */
      if (currentAudio) {
        currentAudio.pause();
        currentAudio = null;
      }
      ecrireBulle(data.lien
        ? "Tadaaam ! Quelle star ! Scannez le QR code pour emporter votre affiche."
        : "Tadaaam ! Quelle star ! Touchez votre affiche pour l'admirer en grand.");
    }, 380);
  } catch (err) {
    if (visite !== visiteEnCours) return;
    stopMagicProgress(false);
    validateControls.classList.remove("hidden");
    setThinking(false); /* erreur : on retire l'effet réflexion */
    clearExpression();
    speakText("Oups, mon sortilège a rencontré un petit nuage. Réessayez de valider votre photo !");
    console.error(err);
  } finally {
    if (visite === visiteEnCours) generation = null;
  }
});

function oublierSelfie() {
  capturedSelfieBase64 = null;
  selfiePreviewImg.removeAttribute("src");
  captureCanvas.width = captureCanvas.height = 1;
}

function oublierResultat() {
  resultImg.removeAttribute("src");
  lightboxImg.removeAttribute("src");
  QR.effacer(qrPhoto);
  qrBox.classList.add("hidden");
}

btnAnotherPoster.addEventListener("click", () => {
  oublierResultat();
  stepResult.classList.add("hidden");
  stepPosters.classList.remove("hidden");
});

/* ================= VISIONNEUSE PLEIN ÉCRAN (LIGHTBOX) ================= */
resultPosterTrigger.addEventListener("click", () => {
  if (resultImg.src) {
    lightboxImg.src = resultImg.src;
    lightbox.showModal();
  }
});

btnCloseLightbox.addEventListener("click", () => {
  lightbox.close();
});

lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) {
    lightbox.close();
  }
});

/* ================= TCHAT & CHANGEMENT DE PERSONA ================= */
const personaConfig = {
  animateur: {
    role: "L'Animateur Farceur",
    welcome: ACCUEILS.animateur
  },
  jeux: {
    role: "L'Animateur Farceur",
    welcome: ACCUEILS.jeux
  },
  professeur: {
    role: "Le Professeur",
    welcome: ACCUEILS.professeur
  },
  voyant: {
    role: "L'Astrologue",
    welcome: ACCUEILS.voyant
  }
};

let tourDeParole = 0; /* change à chaque coupure : une voix encore en chargement ne part plus */
/* Coupe net la voix, la bouche et l'expression en cours */
function faireTaire() {
  tourDeParole++;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  pendingWink = false;
  stopMouthAnimation();
  clearExpression();
  setThinking(false);
}

function afficherPersona(mode) {
  currentPersona = mode;
  modeBtns.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.mode === mode)));
  Object.keys(panels).forEach((key) => panels[key].classList.toggle("active", key === mode));
  ecrire(personaRole, personaConfig[mode].role);
  djinnImg.src = personaSprites[mode].closed;
  fermerOracle();
  fermerProduits();
  afficherTchatJeux(false);
  if (mode === "jeux") Jeux.arriver();
  else Jeux.quitter();
}

/* Dans les jeux, leur barre remplace celle du tchat ; le client la rappelle au besoin, sans quitter sa partie (jeux.js) */
function afficherTchatJeux(ouvert) {
  const jeux = currentPersona === "jeux";
  if (jeux && !ouvert && !chatForm.classList.contains("hidden")) { /* retour au jeu : rien ne part sans le client */
    annulerDictee();
    abandonnerEnvoi();
    chatInput.value = "";
    faireTaire();
  }
  panels.jeux.classList.toggle("parle", jeux && ouvert);
  chatForm.classList.toggle("hidden", jeux && !ouvert);
  document.getElementById("barre-jeux").classList.toggle("hidden", !jeux || ouvert);
  document.getElementById("btn-retour-jeu").classList.toggle("hidden", !jeux);
}

modeBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    if (mode === currentPersona || generation) return; /* une affiche est en cours de création */

    if (envoiDictee) chatInput.value = "";
    abandonnerEnvoi();
    const quitteLaPose = !stepSelfie.classList.contains("hidden");
    annulerDictee();
    faireTaire();
    afficherPersona(mode);
    chatHistory = [];
    abandonnerQuestion();
    if (quitteLaPose) {
      stopCamera();
      oublierSelfie();
      stepSelfie.classList.add("hidden");
      stepPosters.classList.remove("hidden");
    }
    triggerAvatarBounce(); /* rebond au changement de persona */
    speakText(personaConfig[mode].welcome);
  });
});

const ATTENTE_MS = 2000; /* une phrase d'attente toutes les 2 secondes */
let attenteTchat = null; /* { minuterie, annulation } de la question en cours */
function finirAttente() {
  clearInterval(attenteTchat?.minuterie);
  speechBubble.removeAttribute("aria-busy");
}
/* La question en cours ne sera plus affichée : le serveur est prévenu, et l'IA s'arrête d'écrire */
function abandonnerQuestion() {
  demandeTchat++;
  question = null;
  finirAttente();
  attenteTchat?.annulation.abort();
  attenteTchat = null;
}
/* Phrases d'attente du personnage, tant que rien d'autre ne s'écrit dans la bulle */
function faireAttendre() {
  finirAttente();
  const phrase = Repliques.attente(currentPersona);
  let rang = 0;
  speechBubble.setAttribute("aria-busy", "true"); /* lecteur d'écran : seule la réponse est lue */
  ecrireBulle(phrase(0));
  attenteTchat = { annulation: new AbortController(), minuterie: setInterval(() => {
    if (bulle !== phrase(rang)) return finirAttente();
    ecrireBulle(phrase(++rang));
  }, ATTENTE_MS) };
  return attenteTchat.annulation.signal;
}

let demandeTchat = 0; /* seule la dernière question posée reçoit sa réponse à l'écran */
let question = null; /* la dernière, avec l'échange qui la précède : un changement de drapeau la repose */

/* ================= HOROSCOPE : LA PRÉDICTION SUR UNE CARTE ================= */
/* L'IA écrit chaque prédiction sur le moment ; rien n'est enregistré. La carte s'affiche à droite, sans coffret. */
const oracle = document.getElementById("oracle");
const faceOracle = document.getElementById("oracle-carte");
const SIGNES = Object.fromEntries([...document.querySelectorAll("#signes [data-prompt]")].map((b) => [b.dataset.prompt.replace(/^Mon signe est /, ""), b.querySelector("b").textContent]));
const sansAccent = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/* Signe nommé au clavier ou au micro, dans l'une des trois langues : même carte que s'il avait été touché */
function signeDit(texte) {
  const mots = sansAccent(texte).split(/[^a-z]+/);
  return Object.keys(SIGNES).find((fr) => [fr, ...TRADUCTIONS[fr]].some((nom) => mots.includes(sansAccent(nom)))) || null;
}

function montrerOracle(signe, prediction = "") {
  document.getElementById("signes").classList.add("hidden");
  document.getElementById("consigne-signes").classList.add("hidden");
  oracle.classList.remove("hidden");
  Grimoire.page(faceOracle, () => ({
    rang: tr("Votre horoscope"), signe: SIGNES[signe], titre: tr(signe), attente: !prediction,
    texte: prediction || tr("La brume se dissipe dans ma boule de cristal…")
  }));
}
function fermerOracle() {
  oracle.classList.add("hidden");
  faceOracle.replaceChildren();
  document.getElementById("signes").classList.remove("hidden");
  document.getElementById("consigne-signes").classList.remove("hidden");
}
document.getElementById("btn-autre-signe").addEventListener("click", () => {
  abandonnerQuestion(); /* une prédiction encore attendue ne rouvre pas la carte */
  faireTaire();
  fermerOracle();
  speakText("Un autre signe ? Touchez-le, les astres n'attendent que lui.");
});

/* ================= CONSEIL EXPERT : PRODUITS DEMANDÉS ================= */
/* Trois fiches au plus, lues par le serveur dans le catalogue de Personal Shopper. Les photos restent derrière la porte 18+. */
const vitrineProduits = document.getElementById("produits");
let produitsMontres = [];
function peindreProduits() {
  const noeud = (balise, classe, texte = "") => Object.assign(document.createElement(balise), { className: classe, textContent: texte });
  document.getElementById("produits-liste").replaceChildren(...produitsMontres.map((p) => {
    const fiche = noeud("article", "produit"), cadre = noeud("div", "produit-photo"), infos = noeud("div", "produit-infos");
    if (p.photo && majeur) {
      const photo = Object.assign(new Image(), { alt: "", width: 480, height: 480 });
      photo.addEventListener("error", () => cadre.replaceChildren(ecrire(noeud("p", "muted"), "Photo indisponible")));
      photo.src = p.photo;
      cadre.append(photo);
    } else if (p.photo) {
      const b = ecrire(noeud("button", "btn"), "J'ai 18 ans ou plus");
      b.type = "button";
      b.addEventListener("click", () => { ouvrirPortes(true); peindreProduits(); });
      cadre.append(ecrire(noeud("p", "muted"), "Photo réservée aux adultes"), b);
    } else cadre.append(ecrire(noeud("p", "muted"), "Photo indisponible"));
    const nom = noeud("h3", "", p.nom);
    nom.lang = "fr"; /* le catalogue est en français */
    infos.append(nom, noeud("p", "produit-marque", p.marque));
    if (p.prix) infos.append(ecrire(noeud("p", "produit-prix"), "Prix conseillé : {prix}", { prix: () => Langue.euros(p.prix) }));
    if (p.soin) infos.append(Object.assign(noeud("p", "produit-soin", p.soin), { lang: "fr" }));
    infos.append(ecrire(noeud("p", "produit-ref"), "Réf. {n}", { n: p.reference }));
    fiche.append(cadre, infos);
    return fiche;
  }));
}
function montrerProduits(produits) {
  if (!produits?.length) return; /* la conversation continue : les fiches déjà à l'écran restent */
  produitsMontres = produits;
  peindreProduits();
  vitrineProduits.dataset.nombre = produits.length;
  vitrineProduits.classList.remove("hidden");
  document.getElementById("envies").classList.add("hidden");
  document.getElementById("consigne-envies").classList.add("hidden");
}
function fermerProduits() {
  produitsMontres = [];
  document.getElementById("produits-liste").replaceChildren();
  vitrineProduits.classList.add("hidden");
  document.getElementById("envies").classList.remove("hidden");
  document.getElementById("consigne-envies").classList.remove("hidden");
}
document.getElementById("btn-produits-retour").addEventListener("click", fermerProduits);

/* Lit la réponse au fil de l'eau (une ligne JSON par envoi, voir chat.mjs) */
async function lireFlux(res, recevoir) {
  const lecteur = res.body.getReader(), decodeur = new TextDecoder();
  let reste = "";
  for (;;) {
    const { done, value } = await lecteur.read();
    const lignes = (reste + (done ? "\n" : decodeur.decode(value, { stream: true }))).split("\n");
    reste = lignes.pop();
    for (const ligne of lignes) if (ligne) recevoir(JSON.parse(ligne));
    if (done) return;
  }
}

/* Réponse immédiate, sans IA ni réseau : « Bonjour », « Merci », « Ça va ? »… Dans la langue de la formule, sauf drapeau touché. */
let repliqueEclair = null; /* { phrase, dite, son } : un changement de drapeau la traduit */
/* Salutations enregistrées d'avance (public/voix), gardées en mémoire : le Djinn les dit sans appel payant */
const sonsEclair = new Map();
async function chargerSon(fichier) {
  if (!sonsEclair.has(fichier)) {
    const res = await fetch(`voix/${fichier}.mp3`, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`statut ${res.status}`);
    let octets = "";
    for (const o of new Uint8Array(await res.arrayBuffer())) octets += String.fromCharCode(o);
    sonsEclair.set(fichier, btoa(octets));
  }
  return sonsEclair.get(fichier);
}
/* Le texte s'affiche tout de suite, la voix suit. « Merci » et « Au revoir » n'ont pas d'enregistrement : la bouche bouge seule. */
async function direEclair(langue) {
  const { phrase, dite, son } = repliqueEclair;
  pendingWink = true;
  if (!voiceEnabled || !son) return speakText(phrase, null, dite);
  const tour = tourDeParole;
  ecrireBulle(dite);
  const voix = await chargerSon(`${son}-${langue}`).catch((err) => { console.warn("Salutation sans voix :", err.message); return null; });
  if (tour === tourDeParole && bulle === dite) speakText(phrase, voix, dite);
}
function repondreAussitot(text) {
  const eclair = Repliques.eclair(text, currentPersona);
  if (!eclair) return false;
  abandonnerQuestion();
  faireTaire();
  const { phrase, son } = eclair, autre = !Langue.choisie && TRADUCTIONS[phrase][{ en: 0, es: 1 }[eclair.langue]];
  repliqueEclair = { phrase, dite: autre || phrase, son };
  direEclair(autre ? eclair.langue : Langue.code);
  return true;
}

/* « bouton » : question toute prête, déjà dans la langue de l'écran. Le Djinn n'a pas à la deviner. */
async function sendChatMessage(text, bouton = false) {
  if (!text.trim() || generation) return;
  if (envoiDictee) chatInput.value = ""; /* une envie touchée pendant la relecture remplace la dictée */
  abandonnerEnvoi();
  if (!bouton && repondreAussitot(text)) return;
  abandonnerQuestion();
  const demande = demandeTchat;
  const posee = question = { text, avant: [...chatHistory], reponse: null, signe: currentPersona === "voyant" ? signeDit(text) : null };
  if (posee.signe) montrerOracle(posee.signe);
  else if (currentPersona === "voyant") fermerOracle();
  faireTaire();
  /* Expression « Réflexion », aura et perles de pensée pendant toute l'attente */
  djinnImg.src = currentExpressionSprite("reflexion");
  setThinking(true);
  const signal = faireAttendre();

  let recu = "", fin = null, dite = !voiceEnabled, pinceau = null; /* la bulle est repeinte au plus 15 fois par seconde */
  const peindre = () => {
    pinceau = null;
    if (demande !== demandeTchat) return; /* question remplacée, ou client parti */
    const gras = recu.split("**").length % 2 === 0; /* un **gras** pas encore refermé */
    ecrireBulle(gras ? `${recu}**`.replace(/\*\*\*\*$/, "") : recu, true);
  };
  const commencer = () => { /* premiers mots : le Djinn cesse de réfléchir et parle */
    finirAttente();
    speechBubble.setAttribute("aria-busy", "true");
    speechBubble.scrollTop = 0;
    setThinking(false);
    if (voiceEnabled) clearExpression(); /* la bouche attend la voix */
    else startMouthAnimation();
  };
  const conclure = ({ reply, produits }) => {
    clearTimeout(pinceau);
    finirAttente();
    setThinking(false);
    chatHistory.push({ role: "user", content: text }, { role: "assistant", content: reply });
    if (posee.signe) {
      posee.reponse = "Les astres ont parlé. Lisez votre carte.";
      montrerOracle(posee.signe, reply.replaceAll("**", ""));
    } else posee.reponse = reply;
    if (currentPersona === "professeur") montrerProduits(produits);
    pendingWink = true; /* clin d'œil à la fin de la réplique */
    if (!recu && !voiceEnabled) return speakText(reply, null, posee.reponse);
    ecrireBulle(posee.reponse, !!recu);
    if (voiceEnabled) clearExpression(); /* la bouche attend la voix */
    else mouthStopTimer = setTimeout(stopMouthAnimation, 700);
  };

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        persona: currentPersona,
        message: text,
        history: chatHistory,
        langue: Langue.code,
        langueChoisie: bouton || Langue.choisie,
        jeu: currentPersona === "jeux" ? Jeux.numero : undefined,
        voice: voiceEnabled,
        flux: true
      }),
      signal
    });
    if (!res.ok) throw Object.assign(new Error((await res.json().catch(() => ({}))).error), { statut: res.status });
    await lireFlux(res, (ligne) => {
      if (demande !== demandeTchat) return;
      if (ligne.m && !posee.signe) { /* l'horoscope attend d'être entier : sa carte ajuste la taille du texte une seule fois */
        if (!recu) commencer();
        recu += ligne.m;
        pinceau ||= setTimeout(peindre, 66);
      } else if (ligne.fin) {
        fin = ligne.fin;
        conclure(fin);
      } else if (ligne.audio && bulle === posee.reponse) {
        dite = true;
        speakText(fin.reply, ligne.audio, posee.reponse);
      }
    });
    if (demande !== demandeTchat) return;
    if (!fin) throw new Error("réponse interrompue");
    if (!dite && bulle === posee.reponse) speakText(fin.reply, null, posee.reponse); /* la voix n'est pas venue */
  } catch (err) {
    if (demande !== demandeTchat) return;
    clearTimeout(pinceau);
    finirAttente();
    setThinking(false);
    if (fin) return; /* la réponse est à l'écran : seule la voix manque */
    question = null;
    if (posee.signe) fermerOracle();
    clearExpression();
    pendingWink = true;
    speakText(err.statut === 429 ? "Que de questions ! Laissez ma lampe refroidir un moment, puis reprenons."
      : "Un léger nuage de fumée brouille la connexion. Réessayez dans un instant !");
  }
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  if (Date.now() < correctionJusque) return; /* second toucher sur « Corriger », déjà remplacé par « Envoyer » */
  const msg = chatInput.value.trim();
  if (!msg) return;
  chatInput.value = "";
  sendChatMessage(msg);
});

document.querySelectorAll(".chip-btn").forEach((chip) => {
  chip.addEventListener("click", () => {
    const prompt = chip.dataset.prompt;
    if (!prompt) return;
    const signe = /^Mon signe est (.+)$/.exec(prompt)?.[1];
    sendChatMessage(signe ? tr("Mon signe est {signe}", { signe: tr(signe) }) : tr(prompt), true);
  });
});

/* ================= ÉTAT « À L'ÉCOUTE » (FOCUS / CLIC SUR LE CHAMP TCHAT) ================= */
chatInput.addEventListener("focus", () => setAvatarState("state-listening"));
chatInput.addEventListener("click", () => setAvatarState("state-listening"));
chatInput.addEventListener("blur", () => {
  if (!avatarWrapper.classList.contains("state-bounce")) {
    setAvatarState("state-idle");
  }
});

/* ================= DICTÉE AU MICRO ================= */
/* Le son n'est gardé ni sur la borne ni sur le serveur : il est transcrit, puis oublié. */
const btnMicro = document.getElementById("btn-micro");
const onde = document.getElementById("onde");
const amorce = document.getElementById("amorce");
const microPossible = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext);
const DICTEE_MAX_MS = 15000, SILENCE_MS = 1600, SANS_VOIX_MS = 6000, SEUIL_VOIX = 0.018;
let dictee = null;
let etatDictee = ""; /* « », « ecoute » ou « transcrit » */
const RELECTURE_S = 3; /* si /admin ne répond pas : le client relit ce que le Djinn a compris avant que la question ne parte */
let envoiDictee = null; /* { texte, minuterie } pendant cette relecture */
let correctionJusque = 0;

/* « Une envie ? Dites-le (micro) ou tapez-le (clavier) » : les pictogrammes sont dans la phrase */
function peindreAmorce() {
  const phrases = etatDictee === "ecoute" ? [] : etatDictee ? ["Je note…"]
    : ["Une envie ?", microPossible ? "Dites-le {micro} ou tapez-le {clavier}" : "Tapez-la {clavier}"];
  amorce.replaceChildren(...phrases.flatMap((phrase, i) => typo(tr(phrase)).split(/(\{\w+\})/).filter((m) => m.trim()).map((bout) => {
    const nom = /^\{(\w+)\}$/.exec(bout)?.[1];
    if (!nom) return Object.assign(document.createElement("span"), { textContent: bout.trim(), className: phrases.length > 1 && !i ? "amorce-debut" : "" });
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", `#ico-${nom}`);
    svg.append(use);
    return svg;
  })));
}

function etatMicro(etat) {
  etatDictee = etat;
  btnMicro.classList.toggle("ecoute", etat === "ecoute");
  document.getElementById("saisie").classList.toggle("enregistre", etat === "ecoute");
  onde.classList.toggle("hidden", etat !== "ecoute");
  btnMicro.disabled = etat === "transcrit";
  chatInput.disabled = etat !== "";
  peindreAmorce();
}

/* La phrase comprise est dans le champ, et en entier dans la bulle. Le délai se règle dans /admin : au-delà de 0, la phrase
   part seule à la fin du compte à rebours ; à 0, rien ne part sans « Oui, c'est ça ». Toucher le champ arrête tout. */
const btnCorriger = document.getElementById("btn-corriger");
const libelleEnvoi = document.querySelector("#chat-send-btn span");
const btnEnvoyer = document.getElementById("chat-send-btn");
const decompte = document.getElementById("decompte");

function annoncerEnvoi(texte) {
  abandonnerEnvoi();
  faireTaire();
  const delai = infosBoutique?.relecture ?? RELECTURE_S, seul = delai > 0;
  const libelle = seul ? "Envoyer maintenant" : "Oui, c'est ça";
  chatInput.value = texte;
  ecrireBulle(tr(seul ? "J'ai compris : « {texte} »" : "J'ai compris : « {texte} ». C'est bien ça ?", { texte }));
  const courant = envoiDictee = { texte, minuterie: null };
  ecrire(libelleEnvoi, libelle);
  btnEnvoyer.setAttribute("aria-label", tr(libelle));
  chatForm.classList.add("relecture");
  chatForm.classList.toggle("sans-delai", !seul);
  btnCorriger.classList.remove("hidden");
  if (!seul) return;
  chatForm.style.setProperty("--relecture", `${delai}s`);
  const fin = Date.now() + delai * 1000;
  const battre = () => {
    if (envoiDictee !== courant) return;
    const reste = Math.ceil((fin - Date.now()) / 1000);
    if (reste > 0) decompte.textContent = reste;
    else if (generation) corrigerEnvoi(); /* une affiche se crée : la phrase attend dans le champ */
    else chatForm.requestSubmit();
  };
  courant.minuterie = setInterval(battre, 100);
  battre();
}

/* Arrête le compte à rebours ; le texte reste dans le champ */
function abandonnerEnvoi() {
  if (!envoiDictee) return;
  clearInterval(envoiDictee.minuterie);
  envoiDictee = null;
  chatForm.classList.remove("relecture", "sans-delai", "suspendu");
  btnCorriger.classList.add("hidden");
  ecrire(libelleEnvoi, "Envoyer");
  btnEnvoyer.setAttribute("aria-label", tr("Envoyer"));
}

function corrigerEnvoi() {
  if (!envoiDictee) return;
  abandonnerEnvoi();
  ecrireBulle("Corrigez votre phrase, puis touchez Envoyer.");
}
/* Dès que le doigt se pose, le compte à rebours s'arrête : sinon la phrase pouvait partir, et le champ se vider, avant que
   le doigt ne se relève. Le doigt glisse ailleurs ? Rien ne part : les deux boutons restent. */
btnCorriger.addEventListener("pointerdown", () => {
  if (!envoiDictee) return;
  clearInterval(envoiDictee.minuterie);
  chatForm.classList.add("suspendu");
});
btnCorriger.addEventListener("click", () => {
  correctionJusque = Date.now() + 500;
  corrigerEnvoi();
  chatInput.focus();
  chatInput.setSelectionRange(chatInput.value.length, chatInput.value.length);
  navigator.virtualKeyboard?.show();
});
["pointerdown", "focus", "input"].forEach((type) => chatInput.addEventListener(type, corrigerEnvoi));

function annulerDictee() {
  if (!dictee) return;
  dictee.annulation.abort();
  dictee.arreter();
}

async function dicter() {
  if (dictee) return dictee.arreter();
  if (generation) return;
  abandonnerEnvoi(); /* le micro touché pendant la relecture : on redit la phrase */
  abandonnerQuestion(); /* et rien ne s'écrit par-dessus « Je vous écoute… » */
  const annulation = new AbortController(), { signal } = annulation;
  const courante = dictee = { annulation, arreter: () => annulation.abort() };
  const finir = () => {
    if (dictee !== courante) return;
    dictee = null;
    etatMicro("");
    setAvatarState("state-idle");
  };
  let flux;
  try {
    flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (err) {
    console.warn("Micro refusé :", err.name);
    finir();
    if (!signal.aborted) speakText("Le micro n'est pas autorisé sur cette borne. Écrivez-moi au clavier.");
    return;
  }
  let texte = null, tropDeDictees = false;
  try {
    if (signal.aborted) return;
    faireTaire(); /* le Djinn se tait pour écouter */
    chatInput.value = "";
    etatMicro("ecoute");
    ecrireBulle("Je vous écoute… Touchez le micro pour terminer.");
    setAvatarState("state-listening");
    const son = await enregistrer(flux, courante);
    flux.getTracks().forEach((piste) => piste.stop());
    if (signal.aborted) return;
    setAvatarState("state-idle");
    if (!son) texte = "";
    else {
      etatMicro("transcrit");
      const res = await fetch(`/api/ecoute?langue=${Langue.code}`, { method: "POST", headers: { "Content-Type": son.type }, body: son, signal });
      tropDeDictees = res.status === 429;
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `statut ${res.status}`);
      texte = data.texte;
    }
  } catch (err) {
    if (!signal.aborted) console.warn("Dictée indisponible :", err.message);
  } finally {
    flux.getTracks().forEach((piste) => piste.stop());
    finir();
  }
  if (signal.aborted) return;
  if (tropDeDictees) speakText("Mes oreilles ont besoin d'une pause. Écrivez-moi au clavier.");
  else if (texte === null) speakText("La dictée fait une pause. Écrivez-moi au clavier.");
  else if (!texte) speakText("Je n'ai rien entendu. Réessayez, ou écrivez-moi.");
  else annoncerEnvoi(texte);
}

/* La voix du client, en direct : des barres pour les fréquences, du grave à l'aigu, et l'onde elle-même par-dessus.
   30 images par seconde et une trentaine de barres, dans un seul canevas : léger pour la tablette. Renvoie de quoi l'arrêter. */
const BARRES = 30, GRAVE_HZ = 90, AIGU_HZ = 5000;
function dessinerOnde(analyse) {
  analyse.smoothingTimeConstant = 0.72;
  const echelle = Math.min(devicePixelRatio || 1, 1.5), { clientWidth: l, clientHeight: h } = onde;
  onde.width = Math.round(l * echelle);
  onde.height = Math.round(h * echelle);
  const c = onde.getContext("2d"), notes = new Uint8Array(analyse.frequencyBinCount), forme = new Float32Array(1024);
  const rangDe = (hz) => hz / (analyse.context.sampleRate / 2) * notes.length;
  const bornes = Array.from({ length: BARRES + 1 }, (_, i) => Math.round(rangDe(GRAVE_HZ * (AIGU_HZ / GRAVE_HZ) ** (i / BARRES))));
  const cadence = matchMedia("(prefers-reduced-motion: reduce)").matches ? 120 : 32;
  c.scale(echelle, echelle);
  c.lineCap = c.lineJoin = "round";
  let image = null, derniere = 0;
  const tracer = (instant) => {
    image = requestAnimationFrame(tracer);
    if (instant - derniere < cadence) return;
    derniere = instant;
    analyse.getByteFrequencyData(notes);
    analyse.getFloatTimeDomainData(forme);
    c.clearRect(0, 0, l, h);
    const pas = l / BARRES;
    c.strokeStyle = "rgba(122, 79, 181, 0.42)";
    c.lineWidth = Math.max(2, pas * 0.42);
    c.beginPath();
    for (let i = 0; i < BARRES; i++) {
      let fort = 0;
      for (let k = bornes[i]; k <= Math.max(bornes[i], bornes[i + 1] - 1); k++) fort = Math.max(fort, notes[k]);
      const demi = Math.max(1, (fort / 255) ** 1.4 * (h / 2 - 5)), x = (i + 0.5) * pas;
      c.moveTo(x, h / 2 - demi);
      c.lineTo(x, h / 2 + demi);
    }
    c.stroke();
    c.strokeStyle = "#b3204f";
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 0; x <= l; x += 3) {
      const bord = Math.sin(Math.PI * x / l); /* l'onde naît et meurt au repos, aux deux bouts du champ */
      const y = h / 2 - Math.max(-1, Math.min(1, forme[Math.floor(x / l * (forme.length - 1))] * 5)) * bord * (h / 2 - 5);
      if (x) c.lineTo(x, y);
      else c.moveTo(x, y);
    }
    c.stroke();
  };
  tracer(performance.now());
  return () => cancelAnimationFrame(image);
}

/* S'arrête seul après un silence. Renvoie null si personne n'a parlé : rien n'est alors envoyé, ni facturé. */
async function enregistrer(flux, courante) {
  const type = ["audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
  const enregistreur = new MediaRecorder(flux, type ? { mimeType: type } : {});
  const morceaux = [];
  enregistreur.ondataavailable = (e) => { if (e.data.size) morceaux.push(e.data); };
  const termine = new Promise((suite) => { enregistreur.onstop = suite; });
  courante.arreter = () => { if (enregistreur.state !== "inactive") enregistreur.stop(); };

  const contexte = new AudioContext(), analyse = contexte.createAnalyser();
  contexte.createMediaStreamSource(flux).connect(analyse);
  const signal = new Float32Array(analyse.fftSize);
  const eteindreOnde = dessinerOnde(analyse);
  const debut = Date.now();
  let aParle = false, dernierSon = debut;
  const veille = setInterval(() => {
    analyse.getFloatTimeDomainData(signal);
    if (Math.sqrt(signal.reduce((s, v) => s + v * v, 0) / signal.length) > SEUIL_VOIX) { aParle = true; dernierSon = Date.now(); }
    if (Date.now() - debut > DICTEE_MAX_MS || Date.now() - dernierSon > (aParle ? SILENCE_MS : SANS_VOIX_MS)) courante.arreter();
  }, 100);
  enregistreur.start();
  await termine;
  clearInterval(veille);
  eteindreOnde();
  contexte.close();
  return aParle ? new Blob(morceaux, { type: enregistreur.mimeType }) : null;
}

document.getElementById("saisie").classList.toggle("sans-micro", !microPossible);
btnMicro.classList.toggle("hidden", !microPossible);
btnMicro.addEventListener("click", dicter);
document.getElementById("btn-clavier").addEventListener("click", () => {
  chatInput.focus();
  navigator.virtualKeyboard?.show(); /* sans effet là où le navigateur l'ouvre déjà */
});

/* ================= RÉGLAGES DE LA BOUTIQUE ================= */
/* Adresse, horaires, mots d'accueil et délais viennent de /admin. La borne demande leur numéro de version toutes les
   20 secondes ; un changement attend la fin de la visite en cours, pour ne jamais modifier une partie commencée. */
const VERIFICATION_MS = 20000;
const coordonnees = document.getElementById("coordonnees");
const ORIGINE = Object.fromEntries(Object.values(ACCUEILS).map((fr) => [fr, TRADUCTIONS[fr]]));
let infosBoutique = null;
let infosRecues = null; /* plus récentes, appliquées dès que la borne est libre */

function peindreCoordonnees() {
  const infos = [infosBoutique?.adresse, infosBoutique?.horaires?.[Langue.code]].filter(Boolean);
  coordonnees.replaceChildren(...infos.map((texte) => Object.assign(document.createElement("span"), { textContent: texte })));
  coordonnees.classList.toggle("hidden", !infos.length);
}

/* Un mot d'accueil remplacé sans sa traduction s'affiche en français ; un accueil d'origine garde les siennes */
function changerAccueils(accueils) {
  const affiche = Object.keys(ACCUEILS).find((nom) => personaConfig[nom].welcome === bulle);
  Object.assign(TRADUCTIONS, ORIGINE);
  for (const [nom, origine] of Object.entries(ACCUEILS)) {
    const { fr, en, es } = accueils?.[nom] || {};
    const phrase = fr || origine;
    const [enOrigine, esOrigine] = phrase === origine ? ORIGINE[origine] : ["", ""];
    TRADUCTIONS[phrase] = [en || enOrigine, es || esOrigine];
    personaConfig[nom].welcome = phrase;
  }
  if (affiche && currentPersona === affiche) ecrireBulle(personaConfig[affiche].welcome);
}

function appliquerReglages() {
  if (!infosRecues) return;
  const premiere = !infosBoutique;
  infosBoutique = infosRecues;
  infosRecues = null;
  changerAccueils(infosBoutique.accueils);
  peindreCoordonnees();
  poserTransition(infosBoutique.transition);
  habiller(infosBoutique.costumes);
  if (premiere) return;
  Jeux.actualiser(); /* jeux, formules, cartes, moyens de paiement */
  loadPosters();
}

async function verifierReglages() {
  try {
    const res = await fetch("/api/boutique");
    if (!res.ok) throw new Error(`statut ${res.status}`);
    const recues = await res.json();
    /* Tout est comparé, pas seulement la version : un costume de saison change à minuit sans qu'aucun réglage ne bouge */
    infosRecues = JSON.stringify(recues) === JSON.stringify(infosBoutique) ? null : recues;
  } catch (err) {
    console.warn("Réglages de la boutique indisponibles :", err.message);
  }
  if (!touche || !infosBoutique) appliquerReglages();
}

Langue.surChangement(() => {
  peindreAmorce();
  peindreCoordonnees();
  if (envoiDictee) return corrigerEnvoi(); /* drapeau touché pendant la relecture : plus rien ne part sans un nouveau geste */
  if (repliqueEclair?.dite === bulle) {
    repliqueEclair.dite = repliqueEclair.phrase;
    if (!voiceEnabled || !repliqueEclair.son || dictee) return ecrireBulle(repliqueEclair.phrase);
    faireTaire(); /* la salutation est redite dans la nouvelle langue */
    return direEclair(Langue.code);
  }
  ecrireBulle(bulle);
  /* Réponse de l'IA affichée, lue ou attendue : le Djinn la redonne dans la nouvelle langue */
  if (!question || dictee || generation || (question.reponse !== null && bulle !== question.reponse)) return;
  chatHistory = question.avant;
  sendChatMessage(question.text);
});

/* ================= STYLE DES TRANSITIONS ================= */
/* Réglé dans /admin, ou ici par l'icône aux curseurs, derrière le code de l'équipe. Les styles sont dans transitions.css. */
const TRANSITIONS = {
  celeste: ["Fondu céleste", "Les écrans montent en douceur, les cartes s'éventent et se retournent."],
  glissement: ["Glissement doux", "Écrans et cartes arrivent de la droite."],
  grimoire: ["Ouverture grimoire", "Tout s'ouvre comme une page qu'on tourne."],
  aucune: ["Aucune", "Affichage immédiat, le plus léger pour la tablette."]
};
const reglagesDialog = document.getElementById("reglages-dialog");
const etatReglages = document.getElementById("reglages-etat");
let accesReglages = null; /* jeton d'un quart d'heure, oublié à la fermeture */
const poserTransition = (style) => { document.documentElement.dataset.transition = TRANSITIONS[style] ? style : "celeste"; };

function peindreStyles() {
  document.getElementById("styles").replaceChildren(...Object.entries(TRANSITIONS).map(([style, [nom, effet]]) => {
    const b = Object.assign(document.createElement("button"), { type: "button" });
    b.append(ecrire(document.createElement("b"), nom), ecrire(document.createElement("small"), effet));
    b.setAttribute("aria-pressed", String(document.documentElement.dataset.transition === style));
    b.addEventListener("click", () => choisirTransition(style));
    return b;
  }));
}

/* La fenêtre rejoue aussitôt l'effet choisi ; si l'enregistrement échoue, l'ancien style revient */
let demandeStyle = 0;
async function choisirTransition(style) {
  const demande = ++demandeStyle, avant = infosBoutique?.transition;
  poserTransition(style);
  reglagesDialog.style.animation = "none";
  void reglagesDialog.offsetWidth;
  reglagesDialog.style.animation = "";
  peindreStyles();
  ecrire(etatReglages, "Enregistrement…");
  let message = "Connexion impossible. Réessayez.";
  try {
    const res = await fetch("/api/borne/reglages", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jeton: accesReglages, transition: style }) });
    if (demande !== demandeStyle) return;
    if (res.ok) {
      if (infosBoutique) infosBoutique.transition = style;
      ecrire(etatReglages, "Enregistré. Toute la borne utilise ce style.");
      return;
    }
    if (res.status === 401) message = "Saisissez de nouveau le code de l'équipe.";
  } catch { /* hors ligne */ }
  if (demande !== demandeStyle) return;
  poserTransition(avant);
  peindreStyles();
  ecrire(etatReglages, message);
}
document.getElementById("btn-reglages").addEventListener("click", () => Jeux.demanderCode("/api/borne/reglages", () => ({}), ({ jeton }) => {
  accesReglages = jeton;
  peindreStyles();
  ecrire(etatReglages, matchMedia("(prefers-reduced-motion: reduce)").matches ? "Cette tablette demande de réduire les animations : aucun style ne se verra." : "");
  reglagesDialog.showModal();
}));
document.getElementById("reglages-fermer").addEventListener("click", () => reglagesDialog.close());
reglagesDialog.addEventListener("close", () => { accesReglages = null; });

/* ================= CLIENT SUIVANT : PLUS AUCUNE TRACE ================= */
function clientSuivant() {
  visite++;
  abandonnerQuestion();
  generation?.abort();
  generation = null;
  clearInterval(progressTimer);
  progressTimer = null;
  magicLoader.classList.add("hidden");

  document.querySelectorAll("dialog[open]").forEach((d) => d.close());
  annulerDictee();
  abandonnerEnvoi();
  stopCamera();
  faireTaire();
  oublierSelfie();
  oublierResultat();
  setAvatarState("state-idle");

  chatHistory = [];
  chatInput.value = "";
  chatInput.blur();
  selectedPoster = null;
  postersList = [...boutiquePosters];
  accord.checked = false;
  cachets.querySelector('[value="animateur"]').checked = true;

  stepSelfie.classList.add("hidden");
  stepResult.classList.add("hidden");
  Jeux.reinitialiser();
  ouvrirPortes(false);
  afficherPersona("animateur");
  Langue.oublier();
  appliquerReglages(); /* entre deux clients : le moment d'adopter les nouveaux réglages */
  speakText(personaConfig.animateur.welcome);
  touche = false;
}
btnNextClient.addEventListener("click", clientSuivant);

/* ================= INACTIVITÉ : L'ÉCRAN S'EFFACE TOUT SEUL ================= */
/* Délais réglés dans /admin, avertissement compris. Une partie réglée ne disparaît pas pendant une longue confidence, ni
   un QR code pendant le paiement ; passé son délai, l'accès de la borne est perdu : seul le téléphone le garde. */
const INACTIVITE = { visite: 210, payee: 450, avertissement: 30 }; /* secondes */
const idleDialog = document.getElementById("idle-dialog");
const idleCount = document.getElementById("idle-count");
const idleTransfert = document.getElementById("idle-transfert");
let touche = false; /* quelqu'un s'est servi de la borne depuis le dernier effacement */
let minuterieInactivite = null;
let compteARebours = null;
let effacementA = Infinity; /* à l'horloge : une tablette mise en veille efface quand même à son réveil */

function surveillerInactivite() {
  clearTimeout(minuterieInactivite);
  const { visite: libre, payee, avertissement } = { ...INACTIVITE, ...infosBoutique?.inactivite };
  const attente = (Jeux.deverrouille || Jeux.enReglement ? payee : libre) - avertissement;
  effacementA = Date.now() + (attente + avertissement) * 1000;
  minuterieInactivite = setTimeout(() => {
    if (!touche) return;
    if (generation || dictee || (currentAudio && !currentAudio.paused)) {
      surveillerInactivite();
      return;
    }
    if (effacementDepasse()) return;
    avertir();
  }, attente * 1000);
}

function avertir() {
  const battre = () => {
    const reste = Math.ceil((effacementA - Date.now()) / 1000);
    idleCount.textContent = Math.max(0, reste);
    if (reste <= 0) clientSuivant();
  };
  /* Partie payée : dernière occasion de l'emporter, sans prolonger son échéance */
  idleTransfert.classList.toggle("hidden", !Jeux.dessinerTransfert(document.getElementById("idle-qr"), document.getElementById("idle-choix")));
  clearInterval(compteARebours);
  compteARebours = setInterval(battre, 250);
  idleDialog.showModal();
  battre();
}

/* Vrai si le délai est passé sans que les minuteries aient pu agir (veille, onglet endormi) : tout est alors effacé */
function effacementDepasse() {
  if (!touche || generation || Date.now() < effacementA) return false;
  clientSuivant();
  return true;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) effacementDepasse(); });

idleDialog.addEventListener("close", () => {
  clearInterval(compteARebours);
  QR.effacer(document.getElementById("idle-qr"));
  surveillerInactivite();
});
document.getElementById("idle-stay").addEventListener("click", () => idleDialog.close());
["pointerdown", "keydown", "input"].forEach((type) => document.addEventListener(type, () => {
  effacementDepasse(); /* ce geste est peut-être celui du client suivant */
  touche = true;
  if (!idleDialog.open) surveillerInactivite();
}, { capture: true }));

/* ================= SIGNATURE A²i ================= */
/* Sur la borne, le lien ouvre une fenêtre avec le QR code : le client ne quitte jamais l'application */
const a2iDialog = document.getElementById("a2i-dialog");
document.querySelector("[data-a2i]").addEventListener("click", (e) => {
  if (window.innerWidth <= 600) return; /* téléphone : la page s'ouvre directement */
  e.preventDefault();
  QR.dessiner(document.getElementById("a2i-qr"), QR.ADRESSE_A2I, { centre: "a2i" });
  a2iDialog.showModal();
});
document.getElementById("a2i-fermer").addEventListener("click", () => a2iDialog.close());

/* ================= INITIALISATION ================= */
QR.signer(document.getElementById("a2i-qr-mini"));
ecrireBulle(personaConfig.animateur.welcome);
peindreAmorce();
verifierReglages();
setInterval(verifierReglages, VERIFICATION_MS);
loadPosters();
