-- EXÉCUTÉ dans Supabase le 31 décembre 2026, ne pas relancer : 5 cartes Odorat (à deux) et 30 cartes Soirée (groupe).
-- La nouvelle colonne distingue les cartes de groupe ; les 90 cartes d'origine restent « duo ».
begin;

alter table public.cartes_jeux
  add column public_cible text not null default 'duo' check (public_cible in ('duo', 'groupe'));

insert into public.cartes_jeux (id, niveau, type, sens_ou_zone, texte, duree_sec, suggestion_boutique, public_cible) values
  (91, 'Tendre', 'Verite', 'Odorat', 'Quelle senteur choisiriez-vous pour une bougie de massage qui raconterait votre couple : vanille, fleur d''oranger, bois chaud ou épices ?', 0, 'Bougie de massage parfumée', 'duo'),
  (92, 'Complice', 'Verite', 'Odorat', 'Au réveil, sortant de la douche ou juste après l''amour : à quel moment l''odeur de la peau de votre partenaire vous trouble-t-elle le plus ?', 0, 'Huile de massage au parfum discret', 'duo'),
  (93, 'Tendre', 'Action', 'Odorat', 'Fermez les yeux : votre partenaire approche de votre nez son poignet, ses cheveux et son cou, dans le désordre. Devinez chaque fois où vous respirez.', 40, 'Brume parfumée pour le corps', 'duo'),
  (94, 'Tendre', 'Action', 'Odorat', 'Frottez vos paumes comme pour réchauffer une huile parfumée, posez-les sur la nuque de votre partenaire et décrivez-lui la senteur que vous auriez choisie.', 40, 'Huile de massage parfumée', 'duo'),
  (95, 'Complice', 'Action', 'Odorat', 'Respirez la peau de votre partenaire du poignet au creux du coude, sans y poser les lèvres, puis murmurez-lui l''endroit que vous aimeriez parfumer ce soir.', 30, 'Huile sèche parfumée ou parfum de peau', 'duo'),
  (96, 'Tendre', 'Verite', 'Ouie', 'Quel compliment reçu un jour vous fait encore sourire aujourd''hui ?', 0, 'Jeu de cartes de conversation intime', 'groupe'),
  (97, 'Tendre', 'Verite', 'Vue', 'Dans ce groupe, qui a selon vous le regard le plus charmeur, et pourquoi ?', 0, 'Masque loup vénitien ou dentelle', 'groupe'),
  (98, 'Tendre', 'Verite', 'Vue', 'Quel est votre premier réflexe quand une personne vous plaît : trop parler, rougir ou prendre la fuite ?', 0, 'Jeu de cartes gages tendres', 'groupe'),
  (99, 'Tendre', 'Verite', 'Ouie', 'Quelle chanson lancerait votre soirée idéale, et qui dans ce groupe inviteriez-vous à danser en premier ?', 0, 'Bougie d''ambiance sensorielle', 'groupe'),
  (100, 'Tendre', 'Verite', 'Odorat', 'Quelle odeur vous ramène aussitôt à un premier amour ou à un été inoubliable ?', 0, 'Bougie parfumée d''ambiance', 'groupe'),
  (101, 'Tendre', 'Action', 'Ouie', 'Adressez à chaque personne du groupe un compliment sincère, sans jamais utiliser deux fois le même adjectif.', 45, 'Jeu de cartes gages tendres', 'groupe'),
  (102, 'Tendre', 'Action', 'Vue', 'Soutenez le regard d''une personne volontaire sans rire : qui sourit en premier raconte son rendez-vous le plus gênant.', 30, 'Bougie d''ambiance tamisée', 'groupe'),
  (103, 'Tendre', 'Action', 'Vue', 'Mimez la pire technique de séduction que vous connaissiez : le groupe doit deviner la réplique qui va avec.', 30, 'Jeu de défis entre adultes', 'groupe'),
  (104, 'Tendre', 'Action', 'Ouie', 'Imitez avec tendresse la façon de parler d''une personne du groupe, jusqu''à ce que les autres la reconnaissent.', 30, 'Jeu de société coquin', 'groupe'),
  (105, 'Tendre', 'Action', 'Gout', 'Portez un toast au groupe en y glissant les mots « velours », « minuit » et « chocolat ».', 30, 'Chocolats ou gourmandises aphrodisiaques', 'groupe'),
  (106, 'Complice', 'Verite', 'Ouie', 'Quel message coquin avez-vous déjà envoyé, ou failli envoyer, à la mauvaise personne ?', 0, 'Jeu de cartes Action ou Vérité coquin', 'groupe'),
  (107, 'Complice', 'Verite', 'Vue', 'Lumière tamisée, plein soleil ou noir complet : dans quelle ambiance vous sentez-vous irrésistible ?', 0, 'Bougie de massage sensuelle', 'groupe'),
  (108, 'Complice', 'Verite', 'Gout', 'Quel est le lieu le plus inattendu où vous avez échangé un baiser mémorable ?', 0, 'Baume à lèvres gourmand embrassable', 'groupe'),
  (109, 'Complice', 'Verite', 'Toucher', 'Chatouilles, massage ou souffle dans le cou : à quoi ne résistez-vous jamais ?', 0, 'Plumeau chatouilleur', 'groupe'),
  (110, 'Complice', 'Verite', 'Vue', 'Quel petit détail, anodin pour tout le monde, devient terriblement séduisant à vos yeux ?', 0, 'Lingerie fine ou accessoire en dentelle', 'groupe'),
  (111, 'Complice', 'Action', 'Ouie', 'Dites « Tu me passes le sel ? » de trois façons : timide, autoritaire, puis terriblement sensuelle. Le groupe élit sa préférée.', 30, 'Dés coquins action et zone', 'groupe'),
  (112, 'Complice', 'Action', 'Gout', 'Décrivez un fruit sans le nommer, comme si vous parliez de l''amour de votre vie. Le groupe doit le deviner.', 30, 'Gel comestible parfum fruits rouges', 'groupe'),
  (113, 'Complice', 'Action', 'Toucher', 'Avec son accord, massez les épaules de la personne à votre droite pendant qu''elle note votre talent à voix haute, de un à dix.', 30, 'Huile de massage soyeuse', 'groupe'),
  (114, 'Complice', 'Action', 'Vue', 'Traversez la pièce comme sur un podium et terminez par votre regard le plus ravageur. Applaudissements obligatoires.', 30, 'Body dentelle ou nuisette', 'groupe'),
  (115, 'Complice', 'Action', 'Toucher', 'Fermez les yeux : le groupe désigne en silence une personne volontaire. Reconnaissez-la en touchant seulement sa main.', 40, 'Bandeau occultant en satin', 'groupe'),
  (116, 'Audacieux', 'Verite', 'Ouie', 'Quel fantasme accepteriez-vous de résumer au groupe en trois mots, pas un de plus ?', 0, 'Jeu de gages audacieux', 'groupe'),
  (117, 'Audacieux', 'Verite', 'Ouie', 'Plutôt donner les ordres ou les recevoir ? Défendez votre camp en une phrase.', 0, 'Kit domination douce', 'groupe'),
  (118, 'Audacieux', 'Verite', 'Toucher', 'Quel accessoire coquin éveille votre curiosité sans que vous ayez jamais osé l''essayer ?', 0, 'Coffret découverte sensorielle', 'groupe'),
  (119, 'Audacieux', 'Verite', 'Vue', 'Quelle a été votre surprise coquine la plus réussie, ou la plus ratée ? Interdiction de citer un nom.', 0, 'Tenue jeu de rôle ou masque dentelle', 'groupe'),
  (120, 'Audacieux', 'Verite', 'Toucher', 'Quelle règle ne négociez-vous jamais, même dans vos jeux les plus osés ?', 0, 'Coffret initiation BDSM', 'groupe'),
  (121, 'Audacieux', 'Action', 'Ouie', 'Commencez une histoire torride. Toutes les dix secondes, la personne à votre gauche prend la suite, et ainsi de suite.', 60, 'Livre ou jeu de défis érotiques', 'groupe'),
  (122, 'Audacieux', 'Action', 'Ouie', 'Donnez trois ordres espiègles à une personne volontaire, qui garde le droit de refuser d''un clin d''œil.', 30, 'Paddle souple ou cravache fine', 'groupe'),
  (123, 'Audacieux', 'Action', 'Vue', 'Mimez un accessoire coquin sans un mot et sans toucher personne : le groupe a trente secondes pour trouver.', 30, 'Kit découverte 4 accessoires', 'groupe'),
  (124, 'Audacieux', 'Action', 'Vue', 'Retirez un accessoire que vous portez (montre, foulard, veste) avec la lenteur d''un grand numéro de cabaret.', 25, 'Gants longs ou cache-tétons à pompons', 'groupe'),
  (125, 'Audacieux', 'Action', 'Toucher', 'Fermez les yeux : une personne volontaire trace lentement une lettre dans votre dos. Devinez-la, ou avouez un petit secret.', 30, 'Pinceau de caresse satiné', 'groupe');

commit;
