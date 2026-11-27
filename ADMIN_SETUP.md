# Configuration de l’espace d’administration

L’espace `/admin/` utilise Decap CMS et l’authentification GitHub. Le mot de passe transmis dans la conversation n’est pas enregistré dans le site : GitHub vérifie l’identité et les droits d’écriture du compte.

## État et reprise de la configuration OAuth

- Le Worker Cloudflare `site-didier-oauth` existe à l’adresse `https://site-didier-oauth.medardatibu440.workers.dev`, mais la version en production répond encore « Hello World ». Le code sécurisé de [`cloudflare/worker.js`](./cloudflare/worker.js) n’est pas déployé.
- L’éditeur Quick Edit Cloudflare contient actuellement un brouillon invalide. Ne le déployez pas; remplacez-le entièrement par le fichier local et vérifiez qu’il ne reste aucune erreur avant de publier.
- [`admin/config.yml`](./admin/config.yml) contient déjà la bonne URL du Worker et `auth_endpoint: /auth`.
- L’application OAuth GitHub et les secrets `GITHUB_OAUTH_ID` et `GITHUB_OAUTH_SECRET` restent à configurer. Ne placez jamais ces secrets dans les fichiers du site ou dans le dépôt.
- La dernière vérification indiquait que GitHub Pages n’était pas activé pour `didiermavunguofficiel/Site-Didier`. L’activer nécessite une décision distincte; le CMS ne sera pas accessible publiquement tant que le site n’est pas publié.

Reprise, dans cet ordre :

1. Remplacer le contenu entier du Worker dans Cloudflare par [`cloudflare/worker.js`](./cloudflare/worker.js), puis vérifier la syntaxe avant tout déploiement.
2. Créer l’application OAuth GitHub « Didier Mavungu CMS » avec l’URL de rappel `https://site-didier-oauth.medardatibu440.workers.dev/callback`.
3. Enregistrer l’identifiant et le secret comme secrets du Worker dans Cloudflare. Le flux demande les portées `public_repo,user`; le compte autorisé peut ainsi accéder à ses dépôts publics.
4. Après déploiement du Worker sécurisé, tester sa route d’accueil et vérifier que `/auth` refuse une origine non autorisée.
5. Une fois GitHub Pages activé et le site publié, ouvrir `/admin/`, se connecter avec le compte GitHub autorisé et vérifier la gestion des annonces dans `data/agenda.json`.

Avant une connexion GitHub réussie, Decap affiche seulement le bouton « Login with GitHub » : les champs de date, événement, lieu et accès ne sont disponibles qu’après authentification. N’accordez des droits d’écriture sur le dépôt qu’au compte autorisé à gérer les annonces.

La liste d’annonces n’a pas de limite de quantité configurée. Elle est modifiable depuis `/admin/` par les comptes GitHub autorisés à écrire dans le dépôt; les visiteurs du site peuvent uniquement la consulter. Pour chaque annonce, l’administrateur renseigne le titre, la date, l’heure, le lieu et choisit l’action : « Réserver », « Entrée libre » ou « Plus d’infos ». Une réservation ouvre le composeur USSD du téléphone avec `*1122#`; l’annonce précise aussi le numéro M-Pesa +243 817 686 705. Le visiteur doit confirmer le lancement du code et suivre les instructions affichées par l’opérateur. Les annonces peuvent aussi préciser la catégorie, la ville, le statut, les détails et un lien d’information externe. Cochez « Placer dans l’archive des dates passées » pour déplacer une annonce dans la section d’archives. Une annonce décochée dans « Afficher sur le site » reste dans l’administration mais n’est pas visible publiquement.

Le bloc booking de la page Agenda permet aussi de contacter directement l’équipe par e-mail ou WhatsApp. Le bouton « Faire un don » de la page d’accueil ouvre le composeur USSD avec `*1122#` et rappelle le numéro M-Pesa +243 817 686 705. Le visiteur doit confirmer le lancement et le dépôt; le site ne déclenche pas de transfert automatique.
