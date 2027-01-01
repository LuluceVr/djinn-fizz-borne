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
function ecrireBulle(texte) {
  bulle = texte;
  speechBubble.textContent = "";
  /* L'invitation « Ask me in your language » n'accompagne que les mots d'accueil */
  speechBubble.parentElement.classList.toggle("bienvenue", Object.values(personaConfig).some((p) => p.welcome === texte));
  typo(tr(texte)).split(/\*\*(.+?)\*\*/).forEach((morceau, i) => {
    speechBubble.append(i % 2 ? Object.assign(document.createElement("strong"), { textContent: morceau }) : morceau);
  });
  speechBubble.scrollTop = 0;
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

/* Repli automatique : si une image est manquante, on retombe sur le sprite fermé du persona actif */
djinnImg.addEventListener("error", () => {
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

async function speakText(text, audioBase64 = null) {
  ecrireBulle(text);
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

/* Coupe net la voix, la bouche et l'expression en cours */
function faireTaire() {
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
  /* Les jeux n'utilisent pas l'IA : leur barre remplace celle du tchat */
  chatForm.classList.toggle("hidden", mode === "jeux");
  document.getElementById("barre-jeux").classList.toggle("hidden", mode !== "jeux");
  if (mode === "jeux") Jeux.arriver();
  else Jeux.quitter();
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
    demandeTchat++;
    question = null;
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

let demandeTchat = 0; /* seule la dernière question posée reçoit sa réponse à l'écran */
let question = null; /* la dernière, avec l'échange qui la précède : un changement de drapeau la repose */

/* « bouton » : question toute prête, déjà dans la langue de l'écran. Le Djinn n'a pas à la deviner. */
async function sendChatMessage(text, bouton = false) {
  if (!text.trim() || generation) return;
  if (envoiDictee) chatInput.value = ""; /* une envie touchée pendant la relecture remplace la dictée */
  abandonnerEnvoi();
  const demande = ++demandeTchat;
  const posee = question = { text, avant: [...chatHistory], reponse: null };
  ecrireBulle("Djinn Fizz consulte sa lampe…");
  const thinkingStart = Date.now(); /* pour garantir une réflexion bien visible */
  pendingWink = false;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  /* Expression « Réflexion » pendant toute l'attente de la réponse */
  haltMouth();
  clearExpression();
  djinnImg.src = currentExpressionSprite("reflexion");
  setThinking(true); /* aura pulsée + perles de pensée pendant l'attente /api/chat */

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
        voice: voiceEnabled
      })
    });

    const data = await res.json();
    if (demande !== demandeTchat) return;
    if (!res.ok) throw Object.assign(new Error(data.error), { statut: res.status });
    const reply = data.reply || "Abracadabra ! Répétez votre souhait ?";
    chatHistory.push({ role: "user", content: text });
    chatHistory.push({ role: "assistant", content: reply });

    pendingWink = true; /* clin d'œil à la fin de la réplique */
    /* Garantit au minimum 1,5 s d'expression « Réflexion » avant la réplique,
       même si la réponse arrive très vite (évite le clignotement) */
    const minThinkMs = 1500;
    const elapsed = Date.now() - thinkingStart;
    const waitMs = Math.max(0, minThinkMs - elapsed);
    setTimeout(() => {
      if (demande !== demandeTchat) return;
      posee.reponse = reply;
      speakText(reply, data.audioBase64 || null);
    }, waitMs);
  } catch (err) {
    if (demande !== demandeTchat) return;
    question = null;
    const elapsedErr = Date.now() - thinkingStart;
    const waitErrMs = Math.max(0, 1500 - elapsedErr);
    setTimeout(() => {
      if (demande !== demandeTchat) return;
      clearExpression();
      pendingWink = true;
      speakText(err.statut === 429 ? "Que de questions ! Laissez ma lampe refroidir un moment, puis reprenons."
        : "Un léger nuage de fumée brouille la connexion. Réessayez dans un instant !");
    }, waitErrMs);
  } finally {
    /* La réponse (ou l'erreur) est arrivée : on retire l'effet réflexion */
    if (demande === demandeTchat) setThinking(false);
  }
}

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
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
const amorce = document.getElementById("amorce");
const microPossible = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext);
const DICTEE_MAX_MS = 15000, SILENCE_MS = 1600, SANS_VOIX_MS = 6000, SEUIL_VOIX = 0.018;
let dictee = null;
let etatDictee = ""; /* « », « ecoute » ou « transcrit » */
const ENVOI_S = 3; /* le client relit ce que le Djinn a compris avant que la question ne parte */
let envoiDictee = null; /* { texte, minuterie } pendant ce compte à rebours */

/* « Une envie ? Dites-le (micro) ou tapez-le (clavier) » : les pictogrammes sont dans la phrase */
function peindreAmorce() {
  const phrases = etatDictee === "ecoute" ? ["Je vous écoute… touchez pour terminer"] : etatDictee ? ["Je note…"]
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
  btnMicro.disabled = etat === "transcrit";
  chatInput.disabled = etat !== "";
  peindreAmorce();
}

/* La phrase comprise est dans le champ, et en entier dans la bulle. Sans geste du client, elle part au bout de 3 secondes. */
const btnCorriger = document.getElementById("btn-corriger");
const libelleEnvoi = document.querySelector("#chat-send-btn span");
const btnEnvoyer = document.getElementById("chat-send-btn");
const decompte = document.getElementById("decompte");
const bulleComprise = (texte) => ecrireBulle(tr("J'ai compris : « {texte} »", { texte }));

function annoncerEnvoi(texte) {
  abandonnerEnvoi();
  faireTaire();
  chatInput.value = texte;
  bulleComprise(texte);
  const fin = Date.now() + ENVOI_S * 1000;
  const courant = envoiDictee = { texte, minuterie: null };
  const battre = () => {
    if (envoiDictee !== courant) return;
    const reste = Math.ceil((fin - Date.now()) / 1000);
    if (reste > 0) decompte.textContent = reste;
    else if (generation) corrigerEnvoi(); /* une affiche se crée : la phrase attend dans le champ */
    else chatForm.requestSubmit();
  };
  ecrire(libelleEnvoi, "Envoyer maintenant");
  btnEnvoyer.setAttribute("aria-label", tr("Envoyer maintenant"));
  chatForm.classList.add("relecture");
  btnCorriger.classList.remove("hidden");
  courant.minuterie = setInterval(battre, 100);
  battre();
}

/* Arrête le compte à rebours ; le texte reste dans le champ */
function abandonnerEnvoi() {
  if (!envoiDictee) return;
  clearInterval(envoiDictee.minuterie);
  envoiDictee = null;
  chatForm.classList.remove("relecture");
  btnCorriger.classList.add("hidden");
  ecrire(libelleEnvoi, "Envoyer");
  btnEnvoyer.setAttribute("aria-label", tr("Envoyer"));
}

function corrigerEnvoi() {
  if (!envoiDictee) return;
  abandonnerEnvoi();
  ecrireBulle("Corrigez votre phrase, puis touchez Envoyer.");
}
btnCorriger.addEventListener("click", () => {
  corrigerEnvoi();
  chatInput.focus();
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
  const onde = new Float32Array(analyse.fftSize);
  const debut = Date.now();
  let aParle = false, dernierSon = debut;
  const veille = setInterval(() => {
    analyse.getFloatTimeDomainData(onde);
    if (Math.sqrt(onde.reduce((s, v) => s + v * v, 0) / onde.length) > SEUIL_VOIX) { aParle = true; dernierSon = Date.now(); }
    if (Date.now() - debut > DICTEE_MAX_MS || Date.now() - dernierSon > (aParle ? SILENCE_MS : SANS_VOIX_MS)) courante.arreter();
  }, 100);
  enregistreur.start();
  await termine;
  clearInterval(veille);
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
  if (!premiere) Jeux.actualiser(); /* prix, cartes, moyens de paiement */
}

async function verifierReglages() {
  try {
    const res = await fetch("/api/boutique");
    if (!res.ok) throw new Error(`statut ${res.status}`);
    const recues = await res.json();
    infosRecues = recues.version === infosBoutique?.version ? null : recues;
  } catch (err) {
    console.warn("Réglages de la boutique indisponibles :", err.message);
  }
  if (!touche || !infosBoutique) appliquerReglages();
}

Langue.surChangement(() => {
  ecrireBulle(bulle);
  peindreAmorce();
  peindreCoordonnees();
  if (envoiDictee) { /* la phrase comprise ne change pas, seul le Djinn change de langue */
    btnEnvoyer.setAttribute("aria-label", tr("Envoyer maintenant"));
    return bulleComprise(envoiDictee.texte);
  }
  /* Réponse de l'IA affichée, lue ou attendue : le Djinn la redonne dans la nouvelle langue */
  if (!question || dictee || generation || (question.reponse !== null && bulle !== question.reponse)) return;
  chatHistory = question.avant;
  sendChatMessage(question.text);
});

/* ================= CLIENT SUIVANT : PLUS AUCUNE TRACE ================= */
function clientSuivant() {
  visite++;
  demandeTchat++;
  question = null;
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
  idleTransfert.classList.toggle("hidden", !Jeux.dessinerTransfert(document.getElementById("idle-qr")));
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
