/* Répliques du Djinn qui ne passent pas par l'IA : réponses aux formules simples (« Bonjour », « Merci », « Ça va ? »), et
   phrases d'attente pendant qu'une vraie question est étudiée. Chaque ligne : français, anglais, espagnol (« usted »). */
const Repliques = (() => {
  "use strict";
  const ECLAIR = {
    animateur: {
      salut: [
        ["Bonjour, **noble visiteur** ! Ma lampe chauffe déjà : une affiche, un jeu, un secret ?", "Hello, **noble visitor**! My lamp is already warm: a poster, a game, a secret?", "¡Hola, **noble visitante**! Mi lámpara ya está caliente: ¿un cartel, un juego, un secreto?"],
        ["Ah, enfin de la compagnie ! Mille ans dans une lampe, ça rend **bavard**. Que puis-je pour vous ?", "Ah, company at last! A thousand years in a lamp makes one **chatty**. What can I do for you?", "¡Ah, por fin compañía! Mil años en una lámpara vuelven a uno **charlatán**. ¿En qué puedo ayudarle?"],
        ["Salutations ! Vous avez frotté la bonne lampe. **Faites un vœu**, je m'occupe de la fumée.", "Greetings! You rubbed the right lamp. **Make a wish**, I'll handle the smoke.", "¡Saludos! Ha frotado la lámpara correcta. **Pida un deseo**, yo me encargo del humo."]
      ],
      cava: [
        ["Léger comme une volute, et d'humeur **joueuse** ! Et vous, quelle envie vous amène ?", "Light as a wisp of smoke, and feeling **playful**! And you, what brings you here?", "¡Ligero como una voluta y con ganas de **jugar**! Y a usted, ¿qué deseo le trae por aquí?"],
        ["À merveille : ma lampe brille et vous êtes là. **Par quoi commence-t-on** ?", "Wonderful: my lamp is shining and you are here. **Where shall we start**?", "De maravilla: mi lámpara brilla y usted está aquí. **¿Por dónde empezamos?**"]
      ],
      merci: [
        ["Tout le plaisir est pour ma lampe ! Il vous reste **bien plus de trois vœux**.", "The pleasure is all my lamp's! You still have **far more than three wishes**.", "¡El placer es de mi lámpara! Aún le quedan **muchos más de tres deseos**."],
        ["Un merci ? Voilà qui fait **rosir ma fumée**. Une autre envie ?", "A thank-you? That makes **my smoke blush**. Anything else you fancy?", "¿Un gracias? Eso hace **sonrojar mi humo**. ¿Algún otro deseo?"]
      ],
      aurevoir: [
        ["Je rentre dans ma lampe, mais d'une **oreille** seulement. À très vite !", "Back into my lamp I go, but with **one ear** out. See you very soon!", "Vuelvo a mi lámpara, pero con **una oreja** fuera. ¡Hasta muy pronto!"]
      ]
    },
    professeur: {
      salut: [
        ["Bonjour, et bienvenue. Ici, **aucune question n'est gênante** : par laquelle commençons-nous ?", "Hello and welcome. Here, **no question is embarrassing**: which one shall we start with?", "Hola, y le doy la bienvenida. Aquí **ninguna pregunta incomoda**: ¿por cuál empezamos?"],
        ["Enchanté ! Installez-vous, le cours est **particulier** et la curiosité fortement conseillée.", "Delighted! Make yourself comfortable: the lesson is **private** and curiosity strongly advised.", "¡Es un placer! Tome asiento: la clase es **particular** y la curiosidad, muy recomendable."],
        ["Bonjour ! J'ai rangé mes parchemins et ouvert mes oreilles. **Dites-moi tout.**", "Hello! I've put away my scrolls and opened my ears. **Tell me everything.**", "¡Hola! Ya he guardado mis pergaminos y he abierto los oídos. **Cuéntemelo todo.**"]
      ],
      cava: [
        ["Fort bien, merci : mes lunettes sont propres et mes idées **un peu moins**. Et vous, qu'aimeriez-vous explorer ?", "Very well, thank you: my glasses are clean, my thoughts **a little less so**. And you, what would you like to explore?", "Muy bien, gracias: mis gafas están limpias y mis ideas, **un poco menos**. Y a usted, ¿qué le gustaría explorar?"],
        ["On ne peut mieux. Un bon conseil commence par **une confidence** : je vous écoute.", "Never better. Good advice starts with **a confidence**: I'm listening.", "Inmejorable. Un buen consejo empieza por **una confidencia**: le escucho."]
      ],
      merci: [
        ["Avec grand plaisir. La curiosité est **le plus joli des devoirs** : une autre question ?", "With great pleasure. Curiosity is **the sweetest homework**: another question?", "Con mucho gusto. La curiosidad es **el más bonito de los deberes**: ¿otra pregunta?"],
        ["Je vous en prie. **Mention très bien** pour la politesse !", "You're most welcome. **Top marks** for manners!", "No hay de qué. ¡**Matrícula de honor** en cortesía!"]
      ],
      aurevoir: [
        ["La leçon est finie, les **travaux pratiques** commencent. À bientôt !", "The lesson is over, the **practical work** begins. See you soon!", "La lección ha terminado, empiezan las **prácticas**. ¡Hasta pronto!"]
      ]
    },
    voyant: {
      salut: [
        ["Je savais que vous alliez dire cela… Bienvenue ! **Quel est votre signe** ?", "I knew you were going to say that… Welcome! **What's your sign?**", "Sabía que iba a decir eso… ¡Le doy la bienvenida! **¿Cuál es su signo?**"],
        ["Ma boule frémit : une âme curieuse approche. Confiez-moi **votre signe**.", "My crystal ball quivers: a curious soul draws near. Tell me **your sign**.", "Mi bola se estremece: se acerca un alma curiosa. Confíeme **su signo**."],
        ["Les étoiles vous saluent, et l'une d'elles vous a fait **un clin d'œil**. Votre signe ?", "The stars greet you, and one of them just **winked**. Your sign?", "Las estrellas le saludan, y una de ellas le ha **guiñado un ojo**. ¿Su signo?"]
      ],
      cava: [
        ["Vénus est de bonne humeur, donc **moi aussi**. Votre signe, que je regarde la vôtre ?", "Venus is in a good mood, so **I am too**. Your sign, so I can check on yours?", "Venus está de buen humor, así que **yo también**. ¿Su signo, para ver el suyo?"],
        ["Un peu de vertige, la tête dans les étoiles. **Touchez votre signe**, je redescends pour vous.", "A little dizzy, my head in the stars. **Touch your sign** and I'll come down for you.", "Con un poco de vértigo, la cabeza en las estrellas. **Toque su signo** y bajo por usted."]
      ],
      merci: [
        ["Remerciez plutôt **les astres** : je ne fais que lire par-dessus leur épaule.", "Thank **the stars** instead: I merely read over their shoulder.", "Agradézcaselo a **los astros**: yo solo leo por encima de su hombro."],
        ["C'était écrit ! Un autre signe à **interroger** ?", "It was written! Another sign to **consult**?", "¡Estaba escrito! ¿Otro signo que **consultar**?"]
      ],
      aurevoir: [
        ["Nous nous reverrons : **je l'ai vu** dans ma boule. Belle soirée sous les étoiles !", "We'll meet again: **I saw it** in my crystal ball. Enjoy your evening under the stars!", "Volveremos a vernos: **lo he visto** en mi bola. ¡Feliz noche bajo las estrellas!"]
      ]
    }
  };
  const ATTENTE = {
    animateur: [
      ["Je frotte ma lampe, un instant…", "Let me rub my lamp, one moment…", "Froto mi lámpara, un instante…"],
      ["La fumée monte, l'idée aussi…", "The smoke is rising, and so is the idea…", "Sube el humo, y la idea también…"],
      ["Roulement de tambour, s'il vous plaît…", "Drum roll, please…", "Redoble de tambores, por favor…"],
      ["Je consulte mes mille et une nuits…", "I'm leafing through my thousand and one nights…", "Consulto mis mil y una noches…"],
      ["Je chasse un vœu qui s'est échappé…", "I'm chasing a runaway wish…", "Persigo un deseo que se ha escapado…"],
      ["Le rideau frémit, j'arrive…", "The curtain is stirring, here I come…", "El telón se mueve, ya voy…"]
    ],
    professeur: [
      ["Hum… excellente question. J'ajuste mes lunettes…", "Hmm… excellent question. Let me adjust my glasses…", "Mmm… excelente pregunta. Me ajusto las gafas…"],
      ["Je feuillette mes grimoires les plus délicats…", "I'm leafing through my most delicate spellbooks…", "Hojeo mis grimorios más delicados…"],
      ["Je souffle la poussière du bon chapitre…", "I'm blowing the dust off the right chapter…", "Soplo el polvo del capítulo adecuado…"],
      ["Je pèse chaque mot, et quelques plumes…", "I'm weighing every word, and a few feathers…", "Sopeso cada palabra, y algunas plumas…"],
      ["Une note en bas de page me fait rougir…", "A footnote is making me blush…", "Una nota a pie de página me sonroja…"],
      ["Je mets mes idées en ordre, elles sont joueuses…", "I'm putting my thoughts in order, they're playful…", "Pongo mis ideas en orden, son juguetonas…"]
    ],
    voyant: [
      ["La brume tourne dans ma boule de cristal…", "Mist is swirling in my crystal ball…", "La bruma gira en mi bola de cristal…"],
      ["Vénus chuchote, je tends l'oreille…", "Venus is whispering, I'm listening closely…", "Venus susurra, aguzo el oído…"],
      ["Une étoile hésite… elle se décide…", "A star hesitates… it's making up its mind…", "Una estrella duda… ya se decide…"],
      ["Je demande à la Lune, elle adore les potins…", "I'm asking the Moon, she loves gossip…", "Pregunto a la Luna, le encantan los cotilleos…"],
      ["Les planètes se poussent pour mieux vous voir…", "The planets are jostling for a better look at you…", "Los planetas se apartan para verle mejor…"],
      ["L'avenir se recoiffe, encore un instant…", "The future is fixing its hair, one more moment…", "El futuro se está peinando, un instante más…"]
    ]
  };
  for (const familles of [...Object.values(ECLAIR).map((e) => Object.values(e).flat()), ...Object.values(ATTENTE)]) {
    for (const [fr, en, es] of familles) TRADUCTIONS[fr] = [en, es];
  }

  /* Formules reconnues, sans accent ni ponctuation. Langue vide : la formule se dit dans plusieurs langues. */
  const FORMULES = [
    ["salut", "fr", "bonjour|bonsoir|salut|coucou|bjr|bonjour a tous|salutations"], ["salut", "en", "hello|hi|hey|hiya|good morning|good afternoon|good evening|hello there|hi there"],
    ["salut", "es", "hola|buenas|buenos dias|buenas tardes|buenas noches"], ["salut", "", "yo"],
    ["cava", "fr", "ca va|ca va bien|comment ca va|comment va|comment vas tu|comment tu vas|comment allez vous|vous allez bien|tu vas bien|la forme"],
    ["cava", "en", "how are you|how are you doing|how are you today|how is it going|how s it going|what s up|whats up"], ["cava", "es", "que tal|que tal esta|que tal estas|como esta|como estas|como esta usted|como va"],
    ["merci", "fr", "merci|merci beaucoup|merci bien|mille mercis|merci a vous|merci a toi|un grand merci"], ["merci", "en", "thanks|thank you|thank you very much|thank you so much|thanks a lot|many thanks"], ["merci", "es", "gracias|muchas gracias|mil gracias|muchisimas gracias"],
    ["aurevoir", "fr", "au revoir|a bientot|bonne soiree|bonne journee|bonne nuit|a plus"], ["aurevoir", "en", "goodbye|good bye|bye|bye bye|see you|see you soon|good night"], ["aurevoir", "es", "adios|hasta luego|hasta pronto"], ["aurevoir", "", "ciao"]
  ].flatMap(([famille, langue, liste]) => liste.split("|").map((formule) => ({ famille, langue, formule }))).sort((a, b) => b.formule.length - a.formule.length);
  const PRIORITE = ["cava", "merci", "aurevoir", "salut"]; /* « Bonjour, ça va ? » : on répond à la question */
  const POLITESSES = /\b(?:djinn|genie|genio|fizz|astral|professeur|professor|profesor|monsieur|madame|cher|mon ami|my friend|amigo|et vous|et toi|and you|y usted|y tu)\b/g;

  /* { famille, langue } si le message entier n'est fait que de formules ; null dès qu'un autre mot s'y trouve : c'est une vraie question */
  function reconnaitre(message) {
    if (message.length > 60) return null;
    const plat = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
    let reste = plat(message).replace(POLITESSES, " ").replace(/\s+/g, " ").trim();
    const vues = [];
    while (reste) {
      const trouvee = FORMULES.find(({ formule }) => reste === formule || reste.startsWith(`${formule} `));
      if (!trouvee) return null;
      vues.push(trouvee);
      reste = reste.slice(trouvee.formule.length).trim();
    }
    return vues.length ? { famille: PRIORITE.find((f) => vues.some((v) => v.famille === f)), langue: vues.find((v) => v.langue)?.langue || "" } : null;
  }

  const personnage = (persona) => (ECLAIR[persona] ? persona : "animateur"); /* « jeux » : l'Animateur */
  let derniere = "";
  const tirer = (liste) => {
    const choix = liste.filter(([fr]) => fr !== derniere), [fr] = (choix.length ? choix : liste)[Math.floor(Math.random() * (choix.length || liste.length))];
    return (derniere = fr);
  };
  /* Salutations enregistrées une fois pour toutes par sources/voix/generer.mjs : voix/<son>-<langue>.mp3. Une réplique modifiée
     ici demande de relancer ce script ; les tests le signalent. */
  const PARLEES = ["salut", "cava"];
  const son = (persona, famille, rang) => (PARLEES.includes(famille) ? `${persona}-${famille}-${rang + 1}` : null);
  const parlees = () => Object.entries(ECLAIR).flatMap(([persona, familles]) => PARLEES.flatMap((famille) => familles[famille].map(([fr, en, es], rang) => ({ son: son(persona, famille, rang), persona, textes: { fr, en, es } }))));
  /* { phrase (française, clé de traduction), langue de la formule, son (ou null) }, ou null */
  function eclair(message, persona) {
    const vu = reconnaitre(message);
    if (!vu) return null;
    const qui = personnage(persona), liste = ECLAIR[qui][vu.famille], phrase = tirer(liste);
    return { phrase, langue: vu.langue, son: son(qui, vu.famille, liste.findIndex(([fr]) => fr === phrase)) };
  }
  /* Phrases d'attente dans le désordre : deux questions de suite ne commencent pas pareil */
  let depart = Math.floor(Math.random() * 6);
  function attente(persona) {
    const liste = ATTENTE[personnage(persona)], debut = depart++;
    return (rang) => liste[(debut + rang) % liste.length][0];
  }
  return { eclair, attente, parlees };
})();
