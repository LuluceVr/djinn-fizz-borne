# Djinn Fizz V2 : plan révisé des étapes 2 à 5

Révision du 1er janvier 2027. L'étape 1 est en ligne et attend votre recette sur la vraie tablette, un vrai iPhone et avec un vrai paiement. Les étapes 2 à 5 ne commencent qu'après votre accord sur ce document.

## 1. Transfert sur le téléphone et inactivité

### « Continuer sur mon téléphone »

Le bouton actuel, « Sur mon téléphone », prend ce nom. Il reste visible pendant toute la partie payée, y compris quand une carte est ouverte.

### Une seule échéance, fixée au paiement

| | Aujourd'hui | V2 |
|:--|:--|:--|
| Échéance payée | 24 h à partir du paiement | Identique, inscrite une fois pour toutes |
| Transfert sur téléphone | Ne prolonge rien | Ne prolonge rien |
| Mains de Soirée données par la borne | 24 h à partir de la distribution, donc jusqu'à 3 h de trop | Alignées sur l'échéance payée |
| Mains de Soirée données par un téléphone | Alignées sur l'échéance payée (étape 1) | Identique |
| Partie ouverte sur la borne | 3 h au plus | Identique, sans jamais dépasser l'échéance payée |

Avec un QR code SumUp, il existe aujourd'hui deux échéances proches. Le téléphone qui a payé compte 24 h depuis l'affichage du QR code de paiement. Le QR code « Emportez vos cartes » de la borne compte 24 h depuis la confirmation. Je propose une seule échéance, fixée à la confirmation du paiement.

Les écrans affichent désormais le jour et l'heure de fin, lus dans le jeton signé, au lieu de « 24 heures ».

### Verrouillage après 7 min 30

1. Après 7 minutes sans toucher l'écran, la borne affiche un avertissement de 30 secondes, avec le QR code de transfert.
2. Sans réponse, elle verrouille l'écran, efface le jeton et toutes les données du client, puis revient à l'accueil.

### Session payée mais non transférée

**La perte est définitive sur la borne, mais pas pour le client : l'accès se récupère côté serveur.**

- Au paiement, le serveur garde une fiche : numéro de session, formule, échéance, moyen de paiement, référence SumUp. Aucun nom, aucun numéro de téléphone, aucune carte jouée. La fiche est effacée à l'échéance ; seul le journal des réouvertures reste plus longtemps (partie 8).
- La borne affiche un **numéro de partie** à 4 chiffres après le paiement. Il ne donne aucun droit à lui seul.
- L'équipe ouvre la page `/caisse` de son téléphone, retrouve la partie et touche « Rouvrir ». Elle obtient un QR code pour le client.
- L'accès rouvert garde **la même formule et la même échéance**. Chaque réouverture est notée dans la fiche, pour repérer un abus.
- Un client qui a payé par QR code SumUp peut aussi rouvrir la page de retour du paiement sur son téléphone. Cela fonctionne déjà.

Passé l'échéance, l'accès est perdu définitivement.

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

## 5. Base de données simplifiée

Trois nouvelles tables au lieu de huit.

| Table | Contenu |
|:--|:--|
| `jeux` (nouvelle) | Titre, accroche, règles, mécanique et ses réglages, joueurs min/max, coffret, ordre, actif |
| `formules` (nouvelle) | Titre, prix, cartes offertes, jeux ouverts, active |
| `medias` (nouvelle) | Tous les visuels : coffrets, affiches, logo, costumes. Usage, personnage, pose, dates de saison, actif |
| `cartes_jeux` (complétée) | Paquet, active, « téléphone seulement », « jouable en groupe », texte et article en anglais et en espagnol |
| `config_djinn` (complétée) | Enseigne, adresse, horaires (en trois langues), services, personnalités, code caisse, délais, animation du coffret, numéro de version |
| `guides_experts` (inchangée) | Guides produits |

- Les fiches de session payée vont dans le stockage temporaire déjà utilisé pour les photos et la caisse. Il sait effacer ce qui est périmé.
- Le journal des modifications est retiré du périmètre.
- RLS activé partout, sans accès public. Les droits inutiles des rôles publics sont retirés.

**Traductions des cartes.** Elles sont écrites et enregistrées, jamais produites pendant la partie : le client lit un texte relu, sans attente, sans coût et même hors ligne. Elles sont aujourd'hui dans le code. **Décision du 1er janvier 2027 :** des colonnes anglaises et espagnoles sont ajoutées à `cartes_jeux` et pré-remplies avec la migration de l'étape 2, puis modifiables dans `/admin` à l'étape 3. Le script `sources/cartes/colonnes-traductions.sql` est prêt et **non exécuté**. Il remplit 124 cartes sur 125 : la n° 68 (poppers) n'est jamais jouée. Une carte dont le français a changé d'ici là reste vide et apparaît dans la liste finale du script. Une colonne remplie passe avant le code.

Si un texte français change, sa traduction du code n'est plus affichée : la carte reste en français jusqu'à la nouvelle traduction. Une traduction enregistrée dans Supabase n'a pas cette protection : `/admin` devra signaler celles à revoir.

**Mono-enseigne.** Aucune colonne `enseigne_id`. Le multi-boutiques, avec isolation complète des données, fera l'objet d'une phase dédiée au moment de la commercialisation.

**Mise à jour :** propagation en 30 secondes maximum, application entre deux parties.

## 6. Contenu de /admin

| Onglet | Contenu |
|:--|:--|
| Jeux et cartes | Jeux, règles, cinq mécaniques, cartes à l'unité, par lot ou en CSV. Alerte au-delà de 156 caractères. Anglais et espagnol proposés par l'IA à l'enregistrement, puis relus. |
| Formules | Gratuites, ou de 1 à 100 € |
| Visuels | Coffrets, costumes, affiches, animation du coffret oui ou non |
| Boutique | Enseigne, logo, coordonnées, horaires, services |
| Cerveau du Djinn | Personnalités, guides, zone d'essai. Jeux et tarifs repris du catalogue. |
| Réglages | Code caisse, délais d'inactivité, moyens de paiement |

**Non modifiables :** le rappel de sécurité sur les poppers et leur exclusion des cartes, la mention « Image créée par IA » du sceau, la signature A²i.

Le tchat reçoit une limite d'appels et un contrôle de l'historique avant d'accueillir vos informations.

## 7. Étapes

| Étape | Livré | Recette |
|:--|:--|:--|
| 2 | Base, connexion `/admin`, réglages, propagation, bouton de transfert, verrouillage | Connexion, changement du mot de passe pendant une partie payée |
| 3 | Jeux, cartes, formules, tirage vérifié, sessions récupérables | Un vrai paiement, puis une partie rouverte depuis `/caisse` |
| 4 | Images, coffrets, costumes, affiches, marque | Vos visuels, puis un faux fichier image refusé |
| 5 | Cerveau du Djinn | Une série de questions types |

Le gabarit d'impression (carte de 70 × 120 mm, 3 mm de fond perdu, soit 76 × 126 mm, et marge de sécurité) reste un chantier séparé, avec l'export PDF.

## 8. Vos décisions

Rien n'est commencé sur ces points.

### 1. Téléphone hors ligne

La consigne de départ demande une vérification à chaque tirage. Le choix A s'en écarte sur le téléphone.

| | A : vérifié au chargement | B : vérifié à chaque tirage |
|:--|:--|:--|
| Sans réseau | Le jeu continue jusqu'à l'échéance | Le jeu s'arrête |
| Cartes dans le téléphone | Toutes, dès l'ouverture | Une par une |
| Client qui bricole son téléphone | Peut garder les textes après l'échéance | Ne garde que les cartes déjà tirées |
| Nouvelle distribution de Soirée | Toujours vérifiée | Toujours vérifiée |

**Recommandation : B sur la borne, A sur le téléphone.** La borne est connectée et sert à tous les clients. Sur le téléphone, le risque se limite à des textes déjà payés, pour un jeu à 1,50 €. Si la consigne prime, B s'applique partout et la mention « même sans réseau » disparaît.

### 2. Récupération par l'équipe

Le numéro de partie à 4 chiffres sert à retrouver une partie, jamais à l'ouvrir. Si vous validez ce mécanisme :

- **Authentification :** seul un téléphone connecté à `/caisse` peut rouvrir une partie. Changer le code caisse le déconnecte.
- **Journal :** date, numéro de partie, formule, échéance et téléphone utilisé (numéro d'appareil). Aucune donnée sur le client. Conservation proposée : 30 jours.
- **Limites :** trois réouvertures par partie, même formule, même échéance.

Le code caisse est commun à l'équipe : le journal désigne un appareil, pas une personne.

### 3. Base de test

Aucun second projet Supabase n'est créé avant la validation de son coût.
