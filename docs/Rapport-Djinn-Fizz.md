---
title: "Djinn Fizz"
subtitle: "Rapport du projet de borne interactive"
date: "31 décembre 2026"
lang: fr-FR
---

# 1. L'essentiel

Djinn Fizz est une borne tactile pour love-store, animée par un génie. Elle divertit les clients, les conseille et vend un jeu de cartes coquin à **1,50 €**. Le client joue sur la borne, puis emporte le jeu sur son téléphone pendant **24 heures**.

La borne est en ligne. Elle partage l'identité visuelle de la borne Personal Shopper et porte la signature A²i.

| Page | Adresse |
|:-----------|:---------------------------------------------|
| La borne | <https://spontaneous-duckanoo-1ecd1c.netlify.app> |
| Le téléphone de l'équipe | <https://spontaneous-duckanoo-1ecd1c.netlify.app/caisse> |

# 2. Les quatre espaces de la borne

- **L'Affiche Culte (18+).** Avec l'accord du client, une intelligence artificielle pose son visage sur une affiche. Il la récupère par QR code. L'affiche s'efface au bout d'une heure environ.
- **Jeux Coquins (18+).** Trois jeux à deux (la Roue des Désirs, Action ou Vérité, le Défi des 5 Sens) et la Soirée à plusieurs, de 3 à 6 personnes. Chaque carte peut être refusée.
- **Conseil Expert.** Le Professeur répond aux questions à partir des 4 guides de la boutique. Il rappelle les dangers des poppers. Si le client demande un produit précis, sa photo et sa fiche s'affichent, prises dans le catalogue de la boutique.
- **Horoscope.** Des prédictions coquines et humoristiques, selon le signe du client. L'IA les écrit à chaque demande : rien n'est pris dans la base, ni enregistré. Elles s'affichent sur une carte.

# 3. Les cartes

Le jeu compte 125 cartes : 43 Tendres, 42 Complices et 40 Audacieuses. 95 se jouent à deux et 30 sont réservées à la Soirée.

| Où | Cartes jouables | Pourquoi |
|:----------------|:--------------|:-------------------------------------------|
| Sur la borne | 63 | Les Audacieuses et deux Complices ne conviennent pas à un écran public. |
| Sur le téléphone | 94 | Toutes les cartes à deux, sauf une qui parle de poppers, jamais proposée. |
| En Soirée | 30 | Cartes de groupe, complétées par des Vérités du jeu à deux quand elles ont toutes été vues. |

# 4. Le parcours de vente

1. Le client essaie **2 cartes gratuites**. La Soirée, elle, est payante dès le début.
2. L'écran de paiement s'affiche, à 1,50 €.
3. Il choisit sa formule, s'il y en a plusieurs, et paie de l'une des façons ci-dessous.
4. La borne s'ouvre et le client peut emporter son jeu.

| Façon de payer | Comment ça marche | Qui confirme le paiement |
|:-----------------|:------------------------------------|:----------------|
| Avec son téléphone | Il scanne un QR code et paie sur la page SumUp. | SumUp |
| Sur le lecteur SumUp Solo | Le montant s'affiche sur le lecteur posé près de la borne. | SumUp |
| Auprès de l'équipe | Le montant est envoyé au téléphone de l'équipe, qui l'ouvre dans l'application SumUp. | SumUp |
| Réglé en caisse | L'équipe tape son code secret à 6 chiffres sur la borne. | L'équipe |

# 5. L'envoi du montant au téléphone de l'équipe

La borne ne cherche et ne détecte aucun téléphone. **Tout passe par Internet**, sans Bluetooth et sans liaison Wi-Fi directe entre les deux appareils.

1. Sur le téléphone où SumUp est installé, l'équipe ouvre la page `/caisse` et saisit le code caisse. Le téléphone est reconnu pendant 30 jours.
2. L'équipe laisse cette page affichée à l'écran.
3. Sur la borne, le client touche « Payer auprès de l'équipe ».
4. Le téléphone interroge le site toutes les 4 secondes et affiche le montant.
5. L'équipe touche « Encaisser 1,50 € avec SumUp ».

**À savoir.** La borne et le téléphone peuvent être sur deux réseaux différents. Si plusieurs téléphones sont connectés, tous reçoivent le montant. Si la page `/caisse` n'est affichée nulle part, personne ne le reçoit.

# 6. Comment le client repart avec son jeu

- **Il a payé avec son téléphone.** Le bouton de retour de SumUp ouvre le jeu directement sur son téléphone.
- **Il a payé auprès de l'équipe ou en caisse.** Il scanne le QR code « Emportez vos cartes » affiché par la borne.

Ce QR code s'affiche tout seul après l'achat d'un jeu à deux. **Après l'achat d'une Soirée, il faut toucher « Sur mon téléphone »**, en bas de l'écran.

**À dire au client.** Ouvrez le jeu avant de quitter la boutique, puis gardez la page ouverte ou envoyez-vous le lien. Le QR code disparaît de la borne au client suivant.

# 7. Durée de validité et partage

| Accès | Durée |
|:-------------------------|:-------------------------------------------|
| Jeu complet sur le téléphone | 24 heures à partir du paiement, même si le jeu est ouvert plus tard |
| Main secrète distribuée par la borne | 24 heures à partir de la distribution |
| Main secrète distribuée par un téléphone | Jusqu'à la fin de l'accès payé de ce téléphone |
| Borne débloquée | 3 heures au maximum, ou jusqu'au client suivant, ou après 7 minutes 30 sans toucher l'écran |

Avec un paiement par QR code, les 24 heures démarrent à l'affichage de ce QR code, juste avant le paiement.

**Le lien peut être partagé.** Les personnes qui le reçoivent peuvent jouer, sans limite de nombre, pendant le temps restant. Le partage ne prolonge rien : un ami qui ouvre le lien 20 heures après l'achat a 4 heures. Ensuite, le lien s'éteint pour tout le monde.

# 8. Les services utilisés

| Service | Rôle |
|:-----------|:--------------------------------------------------|
| Netlify | Héberge le site et garde provisoirement les affiches |
| Supabase | Contient les jeux, les cartes, les formules, la TVA, le code caisse, les guides et le catalogue des produits |
| SumUp | Encaisse les paiements |
| OpenRouter | Fournit les réponses du Djinn |
| OpenAI | Lit les réponses à voix haute et transcrit les demandes dictées au micro |
| Segmind | Crée les affiches |

La voix du Djinn est payante : elle est coupée par défaut. La dictée au micro est payante aussi, à chaque utilisation. Le son part chez OpenAI pour être transcrit ; la borne ne l'enregistre pas.

**Langues.** La borne et la page du téléphone existent en français, en anglais et en espagnol. « Client suivant » remet la borne en français. La page de l'équipe, `/caisse`, reste en français.

# 9. Où en est le projet

**En service.** Les quatre espaces, les quatre jeux, la page du téléphone de l'équipe et les trois façons de payer sont en ligne.

**Premier paiement par QR code.** Le 31 décembre 2026, un paiement semble avoir abouti : retour de SumUp à 11 h 26, puis ouverture du jeu sur un téléphone. Il reste à le confirmer dans le compte SumUp.

**Pas encore confirmé.** L'ouverture de l'application SumUp depuis la page `/caisse`, sur un vrai téléphone.

# 10. Ce qui reste à faire

1. **Tester le téléphone de l'équipe** en boutique, avec un vrai paiement.
2. **Associer le lecteur SumUp Solo** dans `/admin`, puis faire un vrai paiement dessus.
3. **Faire confirmer les taux de TVA** par le comptable, formule par formule.
4. **Envoyer vos visuels** dans `/admin`, onglet « Visuels » : coffrets, costumes du Djinn et affiches du Studio.

**Deux décisions à prendre**

- Faut-il limiter le partage du lien, par exemple à deux téléphones ?
- Faut-il afficher aussi le QR code tout seul après l'achat d'une Soirée ?
