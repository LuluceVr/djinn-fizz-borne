J'ai décidé de faire évoluer **Djinn Fizz** sur le même modèle d'autonomie totale que **Personal Shopper** : je veux **externaliser tout ce qui est externalisable** dans Supabase (base de données + Supabase Storage) et disposer d'une **interface d'administration sécurisée (`/admin`)** inspirée de celle de `LuluceVr/personal-shopper-borne` pour gérer toute la borne sans toucher au code, ainsi que les améliorations graphiques (dont le compteur sablier).

Avant de coder, peux-tu inspecter le code de l'administration de **`LuluceVr/personal-shopper-borne`** et me proposer un plan d'architecture pour réaliser les évolutions suivantes sur Djinn Fizz :

1. **Catalogue des jeux et cartes (évolutif) :**
   - Créer de nouveaux jeux ou paquets thématiques (en plus des modes actuels).
   - Modifier leurs prix (ou gratuité), le nombre de joueurs min/max, et leurs règles / modes d'emploi.
   - Ajouter, éditer, activer/désactiver des cartes à l'unité ou en masse.

2. **Apparence, costumes du Djinn & Studio Photo :**
   - Uploader et changer les costumes / illustrations du Djinn (avatar principal, réactions, thèmes saisonniers) via **Supabase Storage**.
   - Ajouter, supprimer ou masquer les affiches du Studio Photo directement depuis l'admin.

3. **Cerveau et connaissances complètes du Djinn :**
   - Éditer le prompt / la personnalité du Djinn depuis l'admin.
   - Gérer la base de connaissances complète : guides produits, informations de l'établissement (adresse, horaires, services, règles de la boutique), ainsi que la liste des jeux, leurs tarifs et leurs modes d'emploi détaillés afin que le Djinn puisse renseigner les clients sur tout.

4. **Améliorations graphiques (interface borne & mobile) :**
   - Intégrer un **compteur sablier** visuel et fluide (adapté au processeur graphique léger de la tablette).
   - Soigner les finitions visuelles dans la continuité de la charte violet nuit et or (`#0b0714`, `#150e26`, `#f5c542`).

5. **Réglages généraux et sécurité :**
   - Modifier le code caisse à 6 chiffres, le délai d'inactivité et les textes d'accueil depuis l'admin.
   - Protéger l'accès `/admin` avec le même niveau d'authentification et de sécurité (RLS Supabase) que sur Personal Shopper.

Peux-tu d'abord vérifier le contenu de l'admin de `personal-shopper-borne` et me proposer ton plan technique avant de démarrer ?
