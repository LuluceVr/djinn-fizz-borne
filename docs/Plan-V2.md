# Djinn Fizz V2 : plan des étapes 2 à 5

Révision du 1er janvier 2027, après vos arbitrages. L'étape 2 est réalisée et attend votre recette. Les étapes 3 à 5 restent à faire.

## 1. Transfert sur le téléphone et inactivité

### « Continuer sur mon téléphone »

Le bouton actuel, « Sur mon téléphone », prend ce nom. Il reste visible pendant toute la partie payée, y compris quand une carte est ouverte.

### Une seule échéance, fixée au paiement

| | Avant l'étape 2 | V2 |
|:--|:--|:--|
| Échéance payée | 24 h à partir du paiement | Identique, inscrite une fois pour toutes |
| Transfert sur téléphone | Ne prolonge rien | Ne prolonge rien |
| Mains de Soirée données par la borne | 24 h à partir de la distribution, donc jusqu'à 3 h de trop | Alignées sur l'échéance payée |
| Mains de Soirée données par un téléphone | Alignées sur l'échéance payée (étape 1) | Identique |
| Partie ouverte sur la borne | 3 h au plus | Identique, sans jamais dépasser l'échéance payée |

Avant le paiement, l'écran annonce la durée vendue (« Accès 24 h sur votre téléphone »). Après, il affiche le jour et l'heure de fin, lus dans le jeton signé.

### Verrouillage après 7 min 30

1. Après 7 minutes sans toucher l'écran, la borne affiche un avertissement de 30 secondes, avec le QR code de transfert.
2. Sans réponse, elle verrouille l'écran, efface le jeton et toutes les données du client, puis revient à l'accueil.

### Session payée mais non transférée

**Décision : expiration définitive sur la borne.** Aucune fiche n'est gardée côté serveur, et l'équipe ne peut pas rouvrir la partie. Le bouton « Continuer sur mon téléphone » et le QR code affiché pendant les 30 dernières secondes suffisent au client pour emporter ses cartes, avec la même échéance.

Un client qui a payé par QR code SumUp garde aussi la page de retour du paiement sur son téléphone.

### Aligné à l'étape 3

L'échéance est fixée à l'affichage du QR code ou à l'envoi du montant, avec l'identifiant de la formule, dans le même jeton signé. La borne et le téléphone affichent donc la même heure.

## 2. Sécurité de /admin

La clé de signature de l'administration est dérivée par HKDF-SHA-256 :

| Élément | Valeur |
|:--|:--|
| Secret | `UNLOCK_SECRET` |
| Sel | `ADMIN_PASSWORD` |
| Libellé | `djinn-fizz/admin/v1` |

- Le jeton est signé avec cette clé et vaut 8 h.
- **Changer `ADMIN_PASSWORD` invalide tous les jetons d'administration.** Les sessions clientes, signées avec une autre clé, continuent.
- Le changement de variable demande un nouveau déploiement : c'est à ce moment que les jetons tombent.
- Changer `UNLOCK_SECRET` coupe tout, clients compris. À réserver à une fuite de ce secret.
- HKDF ne ralentit pas un pirate qui devine des mots de passe. Il faut donc un mot de passe long (16 caractères au moins), et 5 essais par quart d'heure, comptés à part du code caisse.
- Sans mot de passe configuré, `/admin` reste fermé.

## 3. Paiement et formules

- L'identifiant de la formule achetée entre dans le jeton signé, avec l'échéance payée.
- **Sur la borne, chaque tirage est demandé au serveur.** Il vérifie la signature, l'échéance et que la formule ouvre bien ce jeu, puis renvoie une seule carte. Aujourd'hui, la borne reçoit ses 63 cartes d'un coup.
- Si la connexion coupe, la borne garde la partie et propose de réessayer. Une carte d'avance est demandée pour ne pas faire attendre.
- Modifier le prix ou les jeux d'une formule ne change pas les accès déjà vendus.

**Une limite à trancher : le téléphone.** Vérifier chaque tirage demande une connexion. Or le jeu fonctionne aujourd'hui sans réseau, et c'est annoncé au client.

| Choix | Effet |
|:--|:--|
| **A, recommandé** | Vérification au chargement des cartes et à chaque distribution de Soirée. Les tirages restent possibles hors ligne jusqu'à l'échéance. |
| B | Vérification à chaque tirage. Plus strict, mais le jeu s'arrête sans réseau. |

## 4. Images

**Dans le navigateur, pour alléger l'envoi :** réduction, conversion en WebP et suppression des données EXIF. Si le navigateur ne sait pas produire de WebP (Safari), il envoie un JPEG.

**Côté Netlify, obligatoire et sans confiance dans l'étape précédente :**

1. Jeton d'administration vérifié.
2. Poids de 4 Mo au plus. Une fonction Netlify accepte 6 Mo, encodage compris.
3. Décodage réel de l'image. L'extension et le type annoncé ne comptent pas. SVG et images animées sont refusés.
4. Dimensions limitées à 4 000 px de côté, contrôlées avant le décodage complet.
5. Suppression des métadonnées et réencodage en WebP.
6. Nom de fichier choisi par le serveur, puis dépôt dans le bucket privé.

L'image passe donc par Netlify. C'est un changement par rapport au plan précédent, qui l'envoyait directement à Supabase.

**Fait à l'étape 4.** L'espace privé s'appelle `visuels`. La borne reçoit ses images par l'adresse `/visuels/…` du site, jamais par Supabase. Une image envoyée puis abandonnée est effacée la nuit suivante, après un jour.

| Visuel | Taille finale | Taille minimale |
|:--|:--|:--|
| Coffret | 840 × 1440 px, recadré en 7:12 | 350 × 600 px |
| Costume | 760 × 760 px, transparence gardée | 400 × 400 px |
| Affiche | 1800 × 2400 px au plus, proportions gardées | 500 × 600 px |

**Costumes.** Deux poses obligatoires (bouche fermée, bouche ouverte) et trois facultatives. Une saison se règle en jour et mois, valable chaque année, à l'heure de Paris. Un costume de saison passe avant un costume permanent.

## 5. Base de données simplifiée

Trois nouvelles tables au lieu de huit.

| Table | Contenu |
|:--|:--|
| `jeux` (nouvelle) | Titre, accroche, règles, mécanique et ses réglages, joueurs min/max, coffret, ordre, actif |
| `formules` (nouvelle) | Titre, prix, cartes offertes, jeux ouverts, active |
| `medias` (nouvelle) | Coffrets, affiches et costumes, une ligne chacun avec toutes ses poses. Usage, personnage, dates de saison, ordre, actif |
| `cartes_jeux` (complétée) | Paquet, active, « téléphone seulement », « jouable en groupe », texte et article en anglais et en espagnol |
| `config_djinn` (complétée) | Enseigne, adresse, horaires (en trois langues), services, personnalités, code caisse, délais, animation du coffret, style des transitions, numéro de version |
| `guides_experts` (inchangée) | Guides produits |

- `jeux` et `formules` ont été créées à l'étape 3, `medias` à l'étape 4, avec le code qui les lit.
- Le journal des modifications est retiré du périmètre.
- RLS activé partout, sans accès public. Les droits inutiles des rôles publics sont retirés.

**Traductions des cartes.** Elles sont écrites et enregistrées, jamais produites pendant la partie. Depuis l'étape 2, elles sont dans `cartes_jeux` pour 124 cartes sur 125 : la n° 68 (poppers) n'est jamais jouée. Elles se modifient dans `/admin` depuis l'étape 3.

Si un texte français change, sa traduction du code n'est plus affichée : la carte reste en français jusqu'à la nouvelle traduction. Depuis l'étape 3, une traduction enregistrée dans Supabase a la même protection : `/admin` la marque « à revoir » jusqu'à ce que l'équipe la relise.

**Mono-enseigne.** Aucune colonne `enseigne_id`. Le multi-boutiques, avec isolation complète des données, fera l'objet d'une phase dédiée au moment de la commercialisation.

**Mise à jour :** propagation en 30 secondes maximum, application entre deux parties.

## 6. Contenu de /admin

| Onglet | Contenu |
|:--|:--|
| Jeux et cartes (fait) | Jeux, règles, cinq mécaniques, cartes à l'unité. 156 caractères au plus. Anglais et espagnol proposés par l'IA à la demande, puis relus. L'import par lot ou en CSV n'est pas fait. |
| Formules (fait) | De 1 à 100 €, en HT ou en TTC, avec un taux de TVA. Un jeu gratuit se règle sur le jeu. |
| Visuels (fait) | Coffrets, costumes, affiches. L'animation du coffret et le style des transitions sont dans « Réglages », rubrique « Apparence ». |
| Boutique | Enseigne, logo, coordonnées, horaires, services |
| Cerveau du Djinn | Personnalités, guides, zone d'essai. Jeux et tarifs repris du catalogue. |
| Réglages | Code caisse, délais d'inactivité, moyens de paiement |

**Non modifiables :** le rappel de sécurité sur les poppers et leur exclusion des cartes, la mention « Image créée par IA » du sceau, la signature A²i.

Le tchat a reçu une limite d'appels et un contrôle de l'historique à l'étape 2.

## 7. Étapes

| Étape | Livré | Recette |
|:--|:--|:--|
| 2 (fait) | Base, connexion `/admin`, réglages, propagation, bouton de transfert, verrouillage | Connexion, changement du mot de passe pendant une partie payée |
| 3 (fait) | Jeux, cartes, formules, TVA, lecteur Solo, tirage vérifié | Un vrai paiement, puis une partie complète |
| 4 (fait, sauf la marque) | Images, coffrets, costumes, affiches, style des transitions. Le logo et l'enseigne restent à faire. | Vos visuels, puis un faux fichier image refusé |
| 5 (fait) | Cerveau du Djinn, Soirée tour par tour sur l'écran maître, réponses au fil de l'eau | Une soirée complète, puis une série de questions types dans la zone d'essai |

Le gabarit d'impression (carte de 70 × 120 mm, 3 mm de fond perdu, soit 76 × 126 mm, et marge de sécurité) reste un chantier séparé, avec l'export PDF.

## 8. Vos décisions du 1er janvier 2027

| Sujet | Décision |
|:--|:--|
| Partie payée non transférée | Expiration définitive sur la borne à 7 min 30. Ni réouverture, ni fiche côté serveur. |
| Base de test | Pas de second projet Supabase. Réglages en brouillon, visibles seulement dans les aperçus Netlify, et sauvegarde avant chaque migration (schéma `sauvegarde`). |
| Dictée | Phrase affichée, puis envoi après un délai réglable dans `/admin` (3 secondes au départ). À 0, rien ne part sans « Oui, c'est ça ». « Corriger », un toucher du champ ou un changement de drapeau annule l'envoi, et la phrase reste dans le champ. |
| Transitions | Quatre styles : Fondu céleste (au départ), Glissement doux, Ouverture grimoire, Aucune. Réglables dans `/admin`, et sur la borne par l'icône aux curseurs, avec le code caisse. |
| Limites anti-abus | Dictée, questions et voix : par minute, par heure et par jour. Réglables dans `/admin`. |
| Tirages | Formule vérifiée par le serveur **à chaque tirage**. |

**Vérification de la formule.** Sur la borne, à chaque tirage. Sur le téléphone, au chargement des cartes et à chaque distribution de Soirée : il joue donc toujours sans réseau.

**Compteurs indisponibles.** Si les compteurs anti-abus ne répondent plus, la dictée et la voix sont bloquées, et le tchat garde 20 questions par heure et par serveur en marche.

**Enregistrements du catalogue.** Jeux, formules, taux et cartes changent tout de suite, sans brouillon : une ligne en préparation reste masquée. Rien ne se supprime, sauf un visuel envoyé, masqué et inutilisé. Le style choisi sur la borne agit aussi tout de suite, même depuis un aperçu.

## 9. Étape 5, règles retenues

**Soirée.** Les téléphones des joueurs ne parlent pas à l'écran maître : il affiche le joueur actif, reçoit le vote du groupe et tient les scores, sans jamais connaître la carte. Autant de tours que de cartes par main (5 au départ). « Nouvelle partie » remet à zéro tours et scores, sans appel au serveur. Le même code (`public/soiree.js`) sert sur la borne et sur le téléphone qui a distribué les mains.

**Cerveau du Djinn.** Personnalités, tons, mots d'accueil et services passent par le brouillon. Les guides, partagés avec Personal Shopper, changent aussitôt sur la borne et sous 5 minutes dans Personal Shopper (durée de son cache) : leur vecteur de recherche est recalculé à l'enregistrement, et l'ancienne version reste dans `sauvegarde.guides_experts_versions`. Boutique, jeux, règles et tarifs sont lus dans la base à chaque question.

**Garde-fous.** Écrits dans `netlify/lib/cerveau.mjs`, après tous les textes modifiables. Le rappel sur les poppers est vérifié après chaque réponse, pour tous les personnages. Il n'apparaît que si la question, un produit trouvé ou la réponse parle de poppers, et une seule fois par conversation (un changement d'onglet ou de client en ouvre une nouvelle). Si le sujet est abordé, la réponse s'affiche d'un coup, une fois contrôlée.

**Sans IA.** Salutations, « Merci » et « Ça va ? » ont leurs réponses dans `public/repliques.js`, avec les phrases d'attente. Salutations et « Ça va ? » sont dites par des fichiers enregistrés d'avance (`public/voix`), sans appel payant ; « Merci » et « Au revoir » restent écrits. Après une réplique ou une voix modifiée, relancer `node sources/voix/generer.mjs` : les tests le rappellent.
