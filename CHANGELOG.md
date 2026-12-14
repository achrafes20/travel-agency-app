# Changelog — Atlas Voyage

Toutes les modifications notables apportées au projet Atlas Voyage sont documentées dans ce fichier.
Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/), et ce projet adhère à [Semantic Versioning](https://semver.org/lang/fr/).

---

## [Non publié] - 2026-12-03 (Suppression du module packs)

### Supprimé
- **Module packs (bundles)**, de bout en bout : API `/api/bundles` (liste, fiche, création, modification, suppression, modération), entités `Bundle`, `BundleService`, `BundleController`, DTO et événement de modération ; pages publiques « Packs » (menu, raccourci d'accueil, section d'accueil, fiche pack) ; page « Packs » et éditeur de l'espace agent, bouton « Packs » du guichet ; page « Packs », filtres et libellés d'audit de l'espace admin ; indicateur « Remises packs offertes » (champ `packs` de `/api/stats/admin`) ; remise pack au panier, à la réservation, sur le voucher PDF et sur les reçus.
- Ligne de pack et lignes « enfant » des réservations (`BookingItem.bundle`, `parentItem`, `BookingItemResponse.bundleId` / `parentItemId`), `Booking.packDiscount`, `CartItem.bundle`, `CartItemRequest.bundleId`, `CounterRequest.bundleId` : une ligne de panier ou de réservation porte toujours une offre (`offerId` obligatoire).
- Tests propres aux packs (`BundleServiceTest`, tests de pack de `CartServiceTest`, `BookingIntegrationTest`, `AgentCounterIntegrationTest`, `HotelBookingPricingTest`), dossier Postman « 03 - Bundles » et requêtes de pack du dossier panier.

### Modifié
- Migration `scripts/migrations/V26__remove_bundles.sql` : les prestations des réservations de pack existantes deviennent des lignes ordinaires (total payé inchangé ; la remise pack est reportée dans la remise de la réservation par `V27__fold_former_pack_discount.sql`), les packs en panier sont retirés, puis les colonnes `bundle_id`, `parent_item_id`, `bookings.pack_discount` et les tables `bundles` / `bundle_offers` sont supprimées.
- Jeu de démonstration (`npm run demo:seed`) : Inès réserve le vol Casablanca → Marrakech et la journée désert dans une même réservation ; le script détecte une démonstration déjà en place grâce au code `ETE2027`.
- Cahier des charges, règles métier, API, manuels, recette et documentation de démonstration mis à jour (§5.3 « Bundles » retiré, sections suivantes renumérotées).

---

## [Non publié] - 2026-12-01 (Améliorations proposées par la revue : packs, suspension, taxis, commissions, confidentialité admin)

Ce lot répond aux six axes soulevés par le groupe de revue (Aymane El ouazzani Touhami & Amine El Hauari). Le plan phasé correspondant est conservé dans [`docs/ameliorations_proposees_plan.md`](docs/ameliorations_proposees_plan.md).

### Ajouté
- **Confidentialité des identifiants (admin)** : endpoint `POST /api/users/{id}/password-reset` (ADMIN) qui envoie à l'utilisateur ciblé le même lien que « Mot de passe oublié ». L'administrateur ne voit jamais le mot de passe et ne le choisit plus. Nouvelle action d'audit `USER_PASSWORD_RESET_TRIGGERED`.
- **Impact d'une suspension** : endpoint `GET /api/users/{id}/suspension-impact` (ADMIN) qui résume avant archivage le nombre de réservations actives (en tant que client et en tant que fournisseur), d'offres actives et de tickets ouverts. La fenêtre de confirmation d'archivage l'affiche désormais pour éviter une suspension aveugle.
- **Coordonnées GPS pour les transferts** : colonnes `offers.pickup_latitude`, `pickup_longitude`, `dropoff_latitude`, `dropoff_longitude` (script `scripts/migrations/V25__taxi_pickup_coordinates.sql` pour la prod ; Hibernate les ajoute automatiquement en dev). Le fournisseur de transfert peut les renseigner en option depuis l'assistant d'offre.
- **Fiche publique d'un transfert** : si le fournisseur a renseigné les coordonnées, une section « Localisation » affiche une carte Leaflet avec la prise en charge, la dépose et un trait pointillé entre les deux, plus deux liens « Ouvrir dans un GPS » (Google Maps `dir?destination=lat,lng`).
- **Chiffre d'affaires réel de la plateforme** : nouveau paramètre `commission.rate.default` (10 % par défaut, modifiable depuis Paramètres > Paiements). Le tableau de bord admin expose un KPI dédié « Chiffre d'affaires plateforme » calculé à la volée (`volume brut × taux de commission`), aux côtés du CA TTC existant. Nouveaux champs `revenue.commissionRevenue` et `revenue.commissionRate` sur `GET /api/stats/admin`.
- **Pré-contrôle de disponibilité des packs** : au moment de la création d'une réservation de pack, chaque prestation composante est vérifiée active (vol non retiré, excursion non modérée). Sinon, erreur `OFFER_INACTIVE` avec le nom précis de la prestation fautive.
- **Disponibilité live des packs** : la réponse `GET /api/bundles` et `GET /api/bundles/{id}` porte désormais `buyable` (booléen) et `unavailableReason` (texte court). La page publique des packs filtre sur `buyable`, et la fiche d'un pack indisponible affiche la raison précise (« Prestation désactivée : … », « Plus de place sur … », « Pack retiré de la vente par l'administration »).

### Modifié
- **Modification d'un utilisateur par l'administrateur** : l'e-mail et le mot de passe ne sont plus modifiables par un administrateur. Un `PUT /api/users/{id}` avec un e-mail différent ou un mot de passe non vide renvoie désormais 400 avec un message explicite (« L'adresse e-mail d'un utilisateur ne peut pas être modifiée par un administrateur… », « Le mot de passe d'un utilisateur ne peut pas être modifié par un administrateur… »). L'administrateur peut toujours changer le nom complet, le rôle et la spécialité fournisseur.
- **Fiche utilisateur de l'administration** : le champ e-mail est affiché en lecture seule ; le champ mot de passe est remplacé par un bouton « Envoyer un lien de réinitialisation du mot de passe » qui appelle le nouvel endpoint ci-dessus. La création d'un compte garde ses champs e-mail et mot de passe (seule la modification est contrainte).
- **Archivage d'un fournisseur** : ses offres actives sont automatiquement retirées de la vente (`active=false`) pour empêcher de nouvelles réservations. Les réservations déjà confirmées restent valides et se déroulent normalement. Le compte-rendu d'audit indique le nombre d'offres retirées. La restauration ne réactive pas les offres : l'administrateur décide offre par offre.
- **Admin > Paramètres** : nouveau réglage « Commission plateforme (%) » dans la section Paiements, bornes 0 à 100, valeur par défaut 10 %.
- **Assistant d'offre (fournisseur de transferts)** : nouveau bloc facultatif « Coordonnées GPS » (latitudes et longitudes de la prise en charge et de la dépose). Validation serveur : si un couple est renseigné, latitude et longitude doivent toutes deux l'être et rester dans les plages `[-90, 90]` et `[-180, 180]`.

### Sans action requise
- **Paiement échelonné pour les agents** : la revue demandait de retirer cette option ; vérification faite, Atlas Voyage n'a jamais proposé de paiement échelonné. L'énumération `PaymentMethod` ne comporte que `ONLINE`, `PAY_ON_ARRIVAL` (et quatre valeurs de compatibilité historiques) ; le guichet agent (`POST /api/bookings/for-client`) force déjà la méthode `PAY_ON_ARRIVAL` à la création. Aucune modification de code.

### Migrations
- `scripts/migrations/V25__taxi_pickup_coordinates.sql` : ajoute `pickup_latitude`, `pickup_longitude`, `dropoff_latitude`, `dropoff_longitude` sur `offers` (nullable, `IF NOT EXISTS`). Aucun impact sur les offres existantes.

### Points connus
- Les tests `BookingIntegrationTest.bundleConsumesAllAndSupplierScoped`, `BookingIntegrationTest.mixedCartAtomicRollback`, `TaxiTransferIntegrationTest.fleetIsOccupiedPerTrip` et trois cas de `CartServiceTest` échouent avant comme après ce lot (attentes figées sur l'ancien modèle de remise de pack ou sur une règle qui a été resserrée depuis — voir le rapport de recette). À traiter dans une passe dédiée.

---

## [Non publié] - 2026-11-14 (Espace hôtelier : réception, planning, documents et cartes de profil)

### Ajouté
- **Carte de profil** dans le menu latéral de tous les espaces (admin, agent, fournisseur, client) : avatar, nom, rôle et, pour un fournisseur, sa spécialité (Hôtels & Riads, Vols, Taxis & transferts…), rappelée aussi sous le bouton de compte.
- **Planning d'occupation** (fournisseur hôtelier > Disponibilités) : chambres libres par type de chambre et par nuit, 14 nuits navigables, code couleur, prix au survol. Endpoint `GET /api/offers/{hotelId}/occupancy` (propriétaire ou administrateur).
- **Tableau de bord hôtelier** : taux d'occupation des 30 prochains jours, nuitées vendues, arrivées des 7 prochains jours et liste des prochaines arrivées.
- **Réservations reçues (hôtelier)** : colonnes Chambre, Séjour (arrivée → départ, nuits) et Voyageurs ; filtres « Arrivée du / au » et par chambre ; raccourcis Aujourd'hui / Demain / 7 jours ; téléphone et note du client dans le détail.
- API des réservations : `offerTypes` et `stay` dans les listes, détail de séjour par ligne, `contactPhone` et `notes` ; filtres `arrivalFrom`, `arrivalTo`, `roomTypeId`.
- **Réception (hôtelier)** : nouvelle page « Réception » avec les arrivées, départs et clients présents d’un jour (navigation par date, impression), compteurs et montant à encaisser.
- **Arrivée des clients** : « Client arrivé », « Non présenté » (annule la réservation et remet les nuits en vente) et « Encaisser » le paiement à l’arrivée, depuis le détail d’une réservation ou la Réception. API : `POST /api/bookings/{id}/check-in`, `POST /api/bookings/{id}/no-show`, `POST /api/payments/for-booking/{bookingId}/collect-cash` (établissement fournissant toute la réservation, agent ou admin). Nouvelles colonnes `bookings.checked_in_at` et `no_show_at` (script `scripts/migrations/V17__booking_arrival_tracking.sql` pour la prod).
- **Planning modifiable** : un clic sur une nuit ouvre un éditeur (plage de nuits, ouvertes ou fermées, chambres ouvertes, prix, séjour minimum). API `PUT /api/room-types/{id}/nights` : découpe les périodes côté serveur, refuse les nuits passées et la fermeture de nuits réservées, fusionne les périodes identiques.
- **Avis clients** : page dédiée (note moyenne, répartition, avis sans réponse, réponse ou modification de la réponse).
- **Tableau de bord hôtelier** : prix moyen par nuit vendue, revenu par chambre disponible (RevPAR) et graphique d’occupation des 30 prochains jours ; 6 indicateurs sur une grille 3 × 2.
- Filtres de réservations `departureFrom` / `departureTo`.
- **Voucher PDF client** entièrement redessiné : bandeau Atlas Voyage avec logo, cartes Voyageur / Réservation, tableau du séjour (arrivée, départ, nuits, chambres, voyageurs), récapitulatif de règlement (« Règlement reçu » ou « À régler à l’arrivée »), totaux, demande du client, QR code signé et conditions, pied de page paginé (logo embarqué dans `backend/src/main/resources/branding/atlas-logo.png`).
- Fiche fournisseur : bandeau Atlas Voyage avec logo, carte « Établissement » (logo de l’établissement s’il existe), couleurs conservées à l’impression.
- **Fiche de réservation fournisseur** (« Imprimer / PDF ») : document A4 avec en-tête légal de l’entreprise (raison sociale, adresse, RC, ICE, IF), client et téléphone, séjour (arrivée, départ, nuits, chambres, voyageurs), tarif par chambre et par nuit, totaux, montant à encaisser à l’arrivée, demande du client, zones de visa et de cachet.
- Réservations : statut et paiement regroupés dans une colonne « Statut · paiement » avec des libellés de paiement distincts (« Paiement annulé », « Paiement à l’arrivée »…).

### Modifié
- Le **type de prestation** n'est plus affiché au fournisseur (une seule spécialité) ; il l'est pour l'admin, l'agent et le client (colonne « Prestation »).
- « Mes offres » : prix « dès … / nuit » (unité selon la prestation), résumé « N types de chambre · M chambres », filtre et colonne Type masqués pour un fournisseur mono-spécialité ; dates des périodes d'hôtel sans heure.
- Tableau de bord client : colonne « Client » retirée (redondante).
- Assistant « Nouvelle offre » / « Modifier l’offre » : plus de cartes de choix du type pour un fournisseur mono-spécialité (étape 1 « Informations générales ») ; l’aperçu n’affiche plus le type et indique l’unité de prix (« / nuit »).
- Le fournisseur propriétaire de toutes les prestations d’une réservation peut encaisser le paiement à l’arrivée (auparavant réservé à l’agent et à l’admin) ; un autre fournisseur reste refusé.
- **Excursions** : recherche par jour de départ et places restantes (corrigée : elle ne trouvait aucun départ), « 10 h » n'apparaît plus comme un lieu ; tarif enfant (2 à 11 ans) ; informations pratiques (point de rendez-vous, inclus / non inclus, langues du guide, difficulté, minimum de participants) ; fiche avec itinéraire en étapes, choix du départ, adultes / enfants et total ; bandeau de recherche compact (participants 1 à 30). Classe `ExcursionFares`.
- **Modifier une réservation au guichet** : bouton « Modifier » (agent) qui rouvre la fiche en mode guichet ; la nouvelle réservation remplace l'ancienne (annulée avec « remplacée par BK-… », places rendues, client prévenu), dans une seule transaction ; refusé si le service a commencé ou si la réservation est déjà payée en ligne. Champ `replacesBookingId` de `POST /api/bookings/for-client`.
- **Statistiques** : revenus des fournisseurs et classements (destinations, offres) calculés sur le montant réel des lignes (tarifs enfant / bébé, nuits, jours de location, véhicules) au lieu de « prix unitaire × quantité ».
- **Tickets de support** :
  - **Correctif : liens des notifications** : ils menaient à une page 404 (`/client/index.html` sans `/frontend`) ; ils ouvrent désormais l'espace du destinataire (client, fournisseur, agent ou administrateur) directement sur le ticket (paramètre `id` lu par les quatre écrans).
  - **Correctif : fermeture d'un ticket « En cours »** : refusée jusqu'ici (bouton affiché mais erreur 409) ; un ticket se ferme désormais depuis tout état non fermé.
  - Responsable unique : la première réponse au client attribue le ticket à l'agent ; sur le ticket d'un collègue, un agent ne peut qu'ajouter une note interne (réponse, statut, priorité et reprise refusés, écran adapté avec bandeau). L'administrateur peut toujours intervenir ; assignation refusée à un compte archivé.
  - Notifications et erreurs en français (« Ticket TK-… : Résolu », « Impossible de passer un ticket « Résolu » à l'état « En cours » ») ; listes de statut limitées aux transitions permises ; rôle du demandeur en français ; ordre des messages stable.
  - Tests : `singleOwnerRulesAndNotificationLinks`, `archivedAgentCannotBeAssigned` ; `TicketPolicyTest` vérifie directement les règles du service.
- **Données de démonstration pour la présentation** :
  - Seeders : 18 offres au lieu de 10 (deux hôtels à Chefchaouen et Essaouira, vols Casablanca → Agadir et Marrakech → Casablanca, Toyota Yaris à Casablanca, transfert aéroport de Casablanca, visites guidées d'Essaouira et de Fès), chacune avec une photo du dépôt qui lui correspond ; disponibilités des voitures et transferts sur 4 mois, départs d'excursion tous les 3 jours sur 3 mois.
  - Comptes : un second agent (Hicham Amrani) et quatre clients (Youssef Alaoui, Inès Martin, Mehdi Bennani, Claire Dubois) ; la cliente de l'historique devient Yasmine Amrani.
  - Historique statistique : références au format de l'application (`BK-AAAAMM-NN`), codes promo `BIENVENUE10` (60 jours) et `PRINTEMPS50` ; textes « démonstration » remplacés par des libellés réalistes (notifications de bienvenue, profils fournisseurs, motifs).
  - Script `npm run demo:seed` (`scripts/demo/peupler-demo.mjs`) : activité créée par l'API (pack, code `ETE2027`, réservations de chaque type et de chaque état, guichet, annulation remboursée, arrivée du jour, avis avec réponse, favoris, tickets) ; sans effet si la démonstration est déjà en place. README : comptes et procédure de préparation.
- **Pages publiques** :
  - Accueil : section Excursions dans « Offres disponibles » ; les 6 raccourcis (dont Packs) sur une seule ligne.
  - Pied de page complet : présentation, catégories (Explorer), liens du compte (connexion ou mon espace, réservations, panier, assistance), engagements (prix TTC en MAD, annulation, paiement) et copyright.
  - « Se connecter » ramène à la page consultée après connexion (`connexion.html?redirect=…`).
  - Panier d'un visiteur : étape 1, invitation à se connecter qui ramène au panier, lien vers les offres.
  - Offre introuvable : titre d'onglet, boutons « Voir toutes les offres » / « Retour à l'accueil » et offres suggérées.
  - Titres d'onglet par catégorie (« Vols | Atlas Voyage »…), un seul titre principal (h1) par page, description pour les moteurs de recherche propre à chaque catégorie, offre et pack (et sur les pages de mot de passe et de vérification d'e-mail).
  - Recherche sans résultat : bouton « Effacer la recherche » et offres disponibles de la même catégorie.
  - Favori cliqué par un visiteur : retour sur l'offre après connexion (lien de retour au bon format) et ajout automatique aux favoris.
  - **Correctif : carte d'une offre** : le marqueur s'affichait « Marker » (texte de remplacement) sur les écrans haute densité ou avec un zoom Windows ≥ 125 %, car Leaflet y charge `marker-icon-2x.png`, absent de `vendor/leaflet`. Remplacé par une épingle SVG aux couleurs d'Atlas Voyage, nette sur tous les écrans ; titre et adresse de la bulle échappés.
  - Fiche d'un transfert : débordement horizontal sur mobile corrigé (bouton radio masqué du choix aller / aller-retour).
- **Espace client** :
  - Bouton « Réserver un voyage » en tête du menu (catalogue public).
  - Fiche d'une réservation : bouton « Une question sur cette réservation ? » qui ouvre un ticket déjà lié (catégorie Réservation, sujet pré-rempli) ; règle d'annulation explicite (« Annulation gratuite jusqu'au … », ou délai dépassé avec renvoi vers le support).
  - Nouveau ticket : réservations présentées lisiblement (référence · prestations · date · statut · montant), en cours d'abord.
  - Mes réservations : recherche « Référence ou prestation » ; la recherche des réservations (tous les espaces) porte aussi sur l'intitulé des prestations.
  - Notifications : montants au format de l'application (4.338,00 MAD), dates lisibles (« 22/11/2026 à 07:00 », heure de paiement à l'heure du Maroc), ponctuation corrigée.
  - **Correctif : Mes favoris** affichait chaque offre « Indisponible », avec une photo par défaut et « Maroc » (champs `primaryImage`, `active`, `cityName` mal lus) ; type en français et prix formaté.
  - Paiement : après un refus de carte, le titulaire et l'expiration restent saisis (seuls le numéro et le CVC sont effacés) ; dates de la prestation lisibles.
  - **Remboursement automatique** : quand le client annule une réservation payée par carte dans le délai d'annulation gratuite, le paiement est remboursé intégralement (passerelle sandbox appelée hors transaction), le client est notifié (« Remboursement effectué ») et la fiche l'indique. Une annulation par le personnel reste remboursée par l'admin : nouvel onglet « À rembourser » (avec compteur) dans les paiements de l'admin (`toRefund=true`), et la fiche du client affiche « Remboursement en cours ». Tests `clientCancellationRefundsCardAutomatically`, `staffCancellationLeavesRefundToAdmin`.
  - Tickets : fermeture et suppression confirmées dans une fenêtre au style du site, erreurs du formulaire affichées sous les champs (plus de `confirm()` / `alert()` du navigateur).
  - Notification d'annulation : « Motif » affiché seulement s'il y en a un.
  - Montants au même format partout (panier compris) ; ligne « Remise » de la commande affichée seulement s'il y a une remise.
  - Ancien catalogue et ancienne fiche d'offre de l'espace client supprimés (code mort, environ 300 lignes) : les offres passent toutes par le site public.
- **Espace admin complet** :
  - Page « Packs » : supervision des packs des agents (prestations, remise, prix, places, statut), filtres par statut et par agent, retrait de la vente avec motif (l'agent est notifié, le pack disparaît du site et ne peut plus être réservé) et remise en vente, suppression d'un pack jamais réservé. Endpoint `POST /api/bundles/{id}/moderation`, colonnes `bundles.active`, `moderation_reason`, `moderated_at` (script `scripts/migrations/V24__bundle_moderation.sql`), actions d'audit `BUNDLE_MODERATED` et `BUNDLE_DELETED`.
  - Tableau de bord : indicateur « Remises packs offertes » (champ `packs` de `/api/stats/admin`).
  - Offres : colonne « Capacité » adaptée au type (véhicules, départs et places, places du vol, chambres) ; fiche complète par type (flotte, caution, assurance, kilométrage des voitures ; flotte, durée et prix aller-retour des transferts ; prix enfant, rendez-vous, langues, difficulté, inclus / non inclus des excursions ; types de chambre et équipements des hôtels ; escales, bagages, tarifs enfant / bébé des vols) ; calendrier limité aux périodes et départs à venir ; l'âge du conducteur n'est plus affiché.
  - Ancienne page « Villes » supprimée (code mort, hors menu) : les villes sont créées automatiquement à la création des offres ; l’API `/api/cities` reste disponible.
  - Journal d'audit : filtre des actions aligné sur les actions réellement enregistrées, libellés lisibles, filtres « Packs » et « Avis », filtre « Codes promo » corrigé (`PROMO_CODE`).
  - Messages d'erreur affichés en rouge.
  - **Correctif : suppression définitive d'un utilisateur** (erreur 500 après 50 s) : l'entrée d'audit `USER_DELETED` était écrite pendant la suppression et attendait le verrou posé par le contrôle de clé étrangère `audit_logs.actor_id` ; elle est maintenant écrite après la validation.
  - **Correctif : accents des messages** du backend (utilisateurs, codes promo, paramètres, journal d'audit, message de maintenance par défaut) : « déjà », « paramètre », « Mise à jour », « très bientôt »…
  - Profil et Notifications : un seul titre ; Tickets : actions en icônes, rôle du demandeur en français ; tableaux resserrés pour tenir dans la page (colonne « Ville » des offres retirée, la ville figure sous le titre) ; gestionnaires factices supprimés (faux « Export prêt », « Paramètre enregistré »).
  - Réservations : un seul titre (celui de la page) ; filtres réorganisés pour l'agence et l'administration (recherche, prestation, fournisseur, paiement sur une ligne ; périodes « Date du service » et « Date de réservation » sur la suivante ; raccourcis de service et boutons Rechercher / Réinitialiser sur une dernière ligne), adaptés à la tablette et au mobile.
  - Équipement « Réception 24h/24 » libellé (fiches hôtel publiques et admin).
- **Page publique « Packs »** (`catalogue.html?type=Packs`) : tous les packs disponibles, filtre par ville (dès deux villes), tri (meilleure remise, prix, départ le plus proche), page vide avec liens vers les vols et excursions. Onglet « Packs » dans le menu et raccourci sur l’accueil, lien « Voir tous les packs » dans la section de l’accueil (3 packs mis en avant), fil d’Ariane cliquable sur la fiche d’un pack ; la carte indique la date du vol (ou du premier départ d’excursion).
- **Remise des packs financée par Atlas Voyage** : les lignes des fournisseurs restent à leur prix (plein tarif adulte / enfant) ; la remise apparaît sur la réservation et au panier comme « Remise pack (offerte par Atlas Voyage) », avant un éventuel code promo, et sur le voucher. Colonne `bookings.pack_discount` (script `scripts/migrations/V23__booking_pack_discount.sql`) ; champs `packDiscount` du panier et de la réservation.
- **Tarif enfant des packs** : somme des prix enfant des prestations (vol, excursion) avec la même remise ; adultes et enfants sur la fiche pack, au panier et à la réservation (`childFinalPrice`).
- **Agence (guichet)** : page « Clients & guichet » (recherche, fiche client avec ses réservations, création d'un compte client) ; réservation au nom d'un client via le site en « mode guichet » (bandeau, confirmation, paiement au guichet, réservation confirmée) — `POST /api/bookings/for-client`, `/api/agent/clients` ; page « Offres & disponibilités » ; réservations filtrées par date de service et par prestation (`offerType`), raccourcis Aujourd'hui / Demain / 7 jours, titre de page ; tableau de bord lisible ; « Réservations créées aujourd'hui » hors annulées ; plus de notification « Nouvelle réservation » pour chaque agent.
- **Packs** : limités aux vols et excursions (offres à date fixe), affichés sur l'accueil, fiche pack (prestations, choix du départ d'excursion, participants, total), réservables par le client ou au guichet ; création / lecture d'un pack corrigées (erreur 500), critères propres à chaque offre du pack au panier.
- **Annuler un départ d'excursion** (météo, groupe insuffisant…) : les réservations du départ sont annulées avec le motif, les places rendues, les paiements en attente annulés et chaque client prévenu ; le départ est fermé. API `POST /api/bookings/departures/{periodId}/cancel` (`{reason}`).
- **Prestataire d'excursions** : départs saisis à la création (une date ou une série), page « Départs & places » (ajout en série, places vendues / restantes, modification des places, suppression d'un départ vide, liste imprimable des participants), réservations avec départ et participants et action « Participants présents », tableau de bord (remplissage, départs, participants), bon d'excursion. API `/api/offers/{id}/departures` (GET, POST, PUT, DELETE) et `/api/stats/supplier/excursions` ; script `scripts/migrations/V22__excursion_details.sql`.
- **Heure locale du Maroc** pour toutes les comparaisons avec les horaires de service (délai d'annulation, critères dans le passé, jour d'arrivée / de prise en charge, clôture des réservations terminées, alertes de fin de période). Les horodatages d'événements restent en UTC.
- **Transferts** : bandeau de recherche compact (même barre que les vols : trajet, lieux, horaires, menu passagers). Notifications de fin de période adaptées (« Fin de service prochaine » pour un transporteur, « Fin de location prochaine » pour un loueur) ; plus d'alerte pour les périodes terminées depuis plus de 2 jours, ni d'alerte « stock faible » pour une flotte.
- **Transporteur** : bouton « Retour effectué » pour le trajet retour d'un aller-retour (`/vehicle-returned`), filtre « Courses du jour » qui inclut les retours (`rideFrom` / `rideTo`), planning compté en trajets, libellés propres aux transferts (en service / hors service), colonne « Flotte » dans Mes offres.
- **Taxis et transferts : flotte et courses** : une course n'épuise plus la période ; chaque trajet (aller, puis retour) occupe ses véhicules de la prise en charge à l'arrivée estimée plus 30 minutes (classe `TaxiFleet`). Un véhicule par tranche de « passagers max » ; prix par véhicule, aller-retour au prix dédié ou deux trajets.
- **Transfert côté client** : recherche filtrée par passagers et horaire, cartes avec total ; fiche avec trajet, véhicule, capacité, attente incluse, conditions, aller simple / aller-retour, horaires, passagers, numéro de vol facultatif et devis en direct.
- **Transporteur** : formulaire (flotte, passagers / valises par véhicule, durée du trajet, attente incluse, prix aller-retour, type de véhicule), « Flotte & planning » (véhicules en service, occupation au pic, courses par jour), réservations avec trajet / horaires / passagers / vol et action « Client pris en charge », tableau de bord (courses du jour et du lendemain, utilisation), bon de transfert imprimable et voucher.
- Colonnes `offers.max_passengers`, `max_luggage`, `round_trip_price`, `trip_minutes`, `waiting_minutes` (et `fleet_size` partagée) : script `scripts/migrations/V21__taxi_fleet_and_vehicle_details.sql`.
- **Service commencé = plus d'annulation** : après la remise du véhicule, l'arrivée du client ou l'enregistrement des passagers, ni le client ni l'agence ne peuvent annuler (seul un remboursement reste possible).
- **Loueur** : « Mes offres » affiche la flotte et la date de fin de location ; étape 4 simplifiée (période louable à la création, renvoi vers « Flotte & planning » en modification) ; contrat de location imprimable (lieux, horaires, conducteur, état du véhicule au départ et au retour, signatures) ; retours en retard signalés (badge, détail, planning, tableau de bord : `car.late`).
- **Location de voiture : flotte et facturation au jour** : une location n'épuise plus la période entière ; chaque jour, les véhicules loués (en attente ou confirmés) sont déduits de la flotte ouverte (classe `CarFleet`). Le prix est le prix du jour × chaque période de 24 h commencée, plus un supplément éventuel de restitution dans un autre lieu.
- **Location : caractéristiques et conditions** : flotte, catégorie, carburant, climatisation, portes, valises, kilométrage inclus, caution, assurance, durée minimale. Fiche client avec heures de prise en charge / restitution, nombre de véhicules, nom et âge du conducteur, devis en direct ; recherche par âge réel du conducteur, filtres catégorie / carburant / kilométrage.
- **Loueur** : page « Flotte & planning » (véhicules libres jour par jour, ouverture / fermeture de jours, prix du jour), réservations avec prise en charge / restitution / conducteur, actions « Véhicule remis » et « Véhicule restitué », tableau de bord (utilisation de la flotte, revenu par jour loué, départs et retours), voucher avec lieux, horaires et conducteur.
- Colonnes `offers.fleet_size`, `category`, `fuel_type`, `air_conditioning`, `doors`, `luggage`, `mileage_limit_km`, `deposit_amount`, `insurance`, `minimum_rental_days`, `one_way_fee`, `bookings.returned_at` (script `scripts/migrations/V20__car_fleet_and_rental_details.sql`, qui rend aussi aux périodes de voitures les véhicules encore retirés par l'ancien modèle).
- **Vols : tarifs par catégorie** : prix enfant (2–11 ans) et bébé (moins de 2 ans, sans siège) ; sur la fiche, adultes / enfants / bébés avec nom, date de naissance (âge contrôlé au jour du départ) et pièce d'identité des adultes ; un bébé au plus par adulte. Classe `FlightFares` partagée par le panier et la réservation.
- **Politique d'annulation par offre** (`freeCancellationHours` : règle de la plateforme, 24 h, 3 jours, 7 jours ou non annulable), affichée sur la fiche, dans la réservation du client et dans le voucher.
- **Après un changement d'horaire**, la réservation du client suit les nouveaux horaires et affiche un bandeau « Accepter le nouvel horaire » / « Annuler sans frais » (annulation possible jusqu'au départ, même hors délai). API `POST /api/bookings/{id}/accept-schedule-change`.
- **Vols réguliers** : « Dupliquer » propose une date ou une série (période + jours de la semaine, 60 vols au maximum).
- Colonnes `offers.free_cancellation_hours`, `offers.child_price`, `offers.infant_price`, `bookings.schedule_changed_at` (script `scripts/migrations/V19__flight_fares_cancellation_schedule_change.sql`).
- **Compagnie aérienne** : page « Vols & sièges » (chaque départ avec sièges vendus / restants, remplissage, ajustement des sièges, passagers) à la place de « Disponibilités » ; « Mes offres » affiche le prochain départ et les places restantes ; réservations reçues avec colonnes Vol, Départ, Passagers (noms) et filtres par vol et date de départ ; « Passagers enregistrés » / « non présentés » le jour du départ. API : `GET /api/stats/supplier/flights`, filtre `offerId` sur `/api/bookings/supplier`, résumé `flight` dans la liste des réservations.
- **Passagers prévenus** d’un changement d’horaire ou du retrait d’un vol vendu (notification avec le nouvel horaire) ; la compagnie confirme avant d’enregistrer un tel changement.
- Voucher PDF et fiche imprimée : noms des passagers et horaires de départ / arrivée d’un vol.
- **Vols : un billet et un siège par passager.** Le panier et la réservation prennent le nombre de passagers comme quantité (prix × passagers, sièges retirés en conséquence) ; auparavant un vol pour 3 passagers ne retirait qu'un siège et n'était facturé qu'une fois. Les excursions envoient aussi le nombre de participants (prix par personne).
- **Fiche d'un vol** : itinéraire (aller / retour, horaires, aéroports, durée, escales), compagnie, numéro, classe, bagages, places restantes, nom et prénom de chaque passager, total ; plus de dates modifiables ni de carte. Galerie construite avec les vraies photos de l'offre (fin des images de Fès / Chefchaouen codées en dur).
- **Recherche de vols** : aller simple par défaut, adultes / enfants / classe (4 classes) ; cartes avec escales, bagage en soute et « Plus que N places ».
- **Création d'un vol** : nombre de sièges à vendre (aller / retour) au lieu des périodes de disponibilité, générées depuis les horaires ; bagages inclus et nombre d'escales (colonnes `offers.baggage_allowance` et `offers.stops`, script `scripts/migrations/V18__flight_baggage_and_stops.sql`) ; « Dupliquer pour une autre date » ; liste des passagers imprimable par vol.
- **Tableau de bord d'une compagnie** : taux de remplissage, départs et sièges restants des 30 prochains jours, prochains départs par tronçon.
- Modification d'une offre (hors hôtel) : les périodes existantes sont mises à jour sur place (identifiant conservé) ; une période réservée ne peut plus être supprimée.
- Données de démonstration : la ville d'un vol est sa destination (Tanger → Casablanca rattaché à Casablanca).
- Catalogue : le filtre par date des vols ne s'appliquait pas (type « Vol » au lieu de « Vols »).
- **Catalogue par type d’offre** : un seul moteur, mais chaque onglet (Hôtels & riads, Vols, Location de voiture, Taxis & transferts, Excursions) a son titre, son fil d’Ariane, son compteur (« 2 vols disponibles »), ses tris (vols : départ le plus tôt, durée ; hôtels : étoiles ; voitures : places ; excursions : durée) et ses informations clés sur les cartes (horaires, aéroports, compagnie, numéro et durée du vol ; boîte, places et lieu de prise en charge ; trajet et véhicule ; durée, guide, transport ; types de chambre et formule). Le filtre « Type d’offre » ne s’affiche plus que sur « Toutes les offres ». Nouveaux filtres : note des clients (hôtels), horaire de départ (vols). Recherche d’hôtel datée : estimation du séjour (« 3 nuits : dès 2.850 MAD »). Unité de prix explicite (« / nuit », « par réservation », « par location », « par trajet »).
- Catalogue « Vols » : 0 résultat par défaut (le filtre du bandeau de recherche s’appliquait sans recherche), corrigé.
- **Application en français uniquement** : l’onglet « Préférences » (langue de l’interface) est retiré du profil pour tous les rôles ; la langue reste forcée à fr. Les préférences de notifications (e-mails) sont conservées.
- **Devise unique : MAD.** Le sélecteur de devise (EUR, USD, GBP indicatifs) est retiré de toutes les barres du haut ; `js/shared/currency.js` affiche toujours en MAD (même API, plus d’appel aux taux de change) et efface l’ancienne préférence `atlas-cur`. Préférences du compte : « Langue » seule. Administration : réglage « Devise par défaut » retiré.
- **Disponibilités (hôtelier)** : la liste « offres affichées » est remplacée par un bloc **Périodes de vente** par type de chambre (dates, chambres ouvertes, prix standard ou de saison, séjour minimum, statut) avec un bouton « Modifier chambres et périodes » qui ouvre l’assistant à l’étape des tarifs ; **alertes** au-dessus du planning (chambre sans période à venir, ventes ouvertes moins de 60 jours, nuits complètes ou fermées). Les autres spécialités gardent la liste.
- Montants de l’espace fournisseur au format des autres espaces (1.092,50 MAD).
- Réservations reçues : état vide avec l’icône de la spécialité du fournisseur (et non plus un avion) ; boutons « Rechercher » et « Réinitialiser » sur la même ligne que les filtres.
- Planning d’occupation : « Aujourd’hui » à gauche, période affichée entre les flèches ; les 14 nuits tiennent dans la carte.
- Espace fournisseur : en-tête identique (fil d’Ariane, titre, sous-titre) sur Réservations, Tickets et Profil ; filtres de « Disponibilités » non tronqués.

### Corrigé
- Recette E2E : la connexion entre deux rôles échouait (403) car les cookies de l’API n’étaient pas effacés ; les scénarios suivants tournaient sur la page de connexion. Les cas fournisseur visaient aussi des pages inexistantes (`availabilities`, `stats`). Ajout de 6 cas hôteliers avec assertions.
- Espace fournisseur : suppression d’un tiroir de réservation de démonstration (données fictives codées en dur) ; affichage mobile du planning, des périodes de vente, de la Réception et des filtres de réservations.
- Détail de réservation : bouton de fermeture fixé en haut à droite, remise masquée quand elle est nulle, libellé de paiement explicite.
- Base de développement : hôtel de test #12 et notifications de test supprimés. Les hôtels #14, #15 et #17 restent désactivés : leurs réservations annulées portent un historique de paiement immuable (`payment_events` en ajout seul).

---

## [Non publié] - 2026-11-14 (Hôtels & riads : inventaire par chambre, recherche fiable)

### Corrigé
- **Un hôtel créé avec l'assistant ne pouvait pas être réservé** : les périodes étaient rattachées à l'établissement et non aux types de chambre. L'assistant gère désormais les périodes **par type de chambre** (dates, chambres disponibles, prix de saison, séjour minimum).
- **Un hôtel à plusieurs types de chambre ne pouvait plus être enregistré** (« périodes qui se chevauchent ») et un enregistrement remplaçait les périodes existantes : synchronisation par identifiant, sans perte.
- « Petit-déjeuner inclus » envoyait `BREAKFAST` (refusé) : code `BREAKFAST_INCLUDED`, ancien code toujours accepté.
- « Prix saison » et « Séjour min » n'étaient pas envoyés ; une chambre retirée n'était pas supprimée.
- **La recherche affichait des hôtels complets ou sans période** : elle tient compte des réservations existantes, nuit par nuit, et des voyageurs (adultes, enfants, chambres). Nouveaux paramètres `adults`, `children`, `rooms` sur `GET /api/offers/search`.
- **Sécurité** : un type de chambre doit appartenir à l'hôtel réservé (panier et réservation).
- Une période contenant des réservations ne peut plus être supprimée, raccourcie ni réduite sous l'occupation ; une chambre réservée retirée est désactivée et non supprimée.
- Devis : occupation réelle et durée maximale paramétrée (au lieu de 30 nuits fixes) ; hôtel inactif refusé.
- Validations : prix > 0, capacités, chevauchement des périodes, heures « HH:mm » (message clair au lieu d'une erreur 500).
- Les messages d'erreur métier précis s'affichent (ils étaient remplacés par « Requête invalide »).
- La modération d'une offre par l'admin renvoyait une erreur 500 (chargement différé hors transaction).
- Fiche hôtel : motif affiché et réservation bloquée quand la chambre choisie ne convient pas ; devis recalculé à chaque changement de voyageurs ; formule repas en clair.
- Bouton « Actif » et « Modifier » du fournisseur : repartent de l'offre complète (chambres, périodes, équipements).

### Ajouté
- Recherche hôtel : adultes, enfants et chambres (au lieu de combinaisons figées), transmis jusqu'à la fiche.
- Assistant : équipements de l'établissement et des chambres, description de chambre, récapitulatif tarifs et disponibilités.
- `HotelOccupancy` (occupation nuit par nuit) et `HotelInventoryRules` (règles partagées assistant / API des chambres) ; tests `HotelInventoryIntegrationTest`.

### Modifié
- Seuls le fournisseur propriétaire et l'administrateur modifient l'inventaire d'un hôtel (l'agent ne le peut plus).
- Scripts `catalogue_filter_check` et `catalogue_features_test` : attentes calculées depuis les données réelles, icônes Font Awesome.

---

## [Non publié] - 2026-11-14 (Design system Tailwind CSS, Font Awesome et Docker)

### Ajouté
- **Docker** : `docker-compose.yml` (MariaDB 10.11, Mailpit, backend, frontend nginx, tests Maven) et `docker-compose.dev.yml` (backend recompilé et redémarré à chaque sauvegarde via Spring Boot DevTools, CSS Tailwind recompilé automatiquement).
- **Tailwind CSS 3.4** : design system compilé (`frontend/css/app.css`, `frontend/css/tw-base.css`), sources dans `frontend/css/tailwind/`, configuration `tailwind.config.js`, scripts `npm run css:build` / `css:watch`.
- **Font Awesome 6 Free** auto-hébergé (`frontend/vendor/fontawesome`) et module d'icônes unique `frontend/js/shared/icons.js`.

### Modifié
- Structure générale identique pour les espaces client, fournisseur, agent et admin (barre du haut, menu latéral, sélecteur de devise, menus déroulants), responsive sous 1 024 px.
- Composants unifiés dans toute l'application : boutons, cartes, badges/statuts, KPI, tableaux, pagination, formulaires, onglets, modales.
- Police unique Plus Jakarta Sans (au lieu de Montserrat, Poppins, Manrope, DM Sans, Arial) et échelle typographique commune (fin des textes de 7 à 9 px).
- Les 5 systèmes d'icônes (Lucide, SVG intégrés par espace, caractères Unicode) sont remplacés par Font Awesome.
- Pages « mot de passe oublié », « réinitialisation », « vérification de l'e-mail », 404 et 500 redessinées.

### Supprimé
- `frontend/css/supplier-utilities.css` et `frontend/css/agent-utilities.css` (utilitaires écrits à la main, remplacés par Tailwind) ; script Lucide chargé depuis unpkg.

---

## [Non publié] - 2026-11-12 (Refonte Hôtels : Établissement parent, Types de chambres & Inventaire par nuit)

### Ajouté
- **Architecture Hôtels Parent/Enfants (Étapes B & C) :**
  - Entité `HotelRoomType` liée à `Hotel` (`@OneToMany`) avec champs `name`, `description`, `maxAdults`, `maxChildren`, `totalRooms`, `pricePerNight`, `mealPlan`, `roomSizeSqm`, `bedType`, `amenities`, `images`, `availabilities`, `active`.
  - Équipements enum typés : `HotelAmenity` (`WIFI`, `SWIMMING_POOL`, `SPA`, etc.) et `RoomAmenity` (`AIR_CONDITIONING`, `SEA_VIEW`, `BALCONY`, etc.).
  - Endpoints REST de gestion fournisseur :
    - `POST /api/offers/{hotelId}/room-types` : création de type de chambre.
    - `PUT /api/room-types/{id}` : mise à jour d'un type de chambre.
    - `PATCH /api/room-types/{id}/toggle` : activation / désactivation.
    - `POST /api/room-types/{id}/periods` : ajout d'une période de disponibilité avec prix personnalisé (`custom_price_per_night`) et séjour minimum (`min_stay_nights`).
    - `DELETE /api/room-types/periods/{id}` : suppression d'une période.
  - Synchronisation automatique du prix d'appel `hotel.basePrice` avec le minimum des prix par nuit des types de chambres actifs (`hotel.syncBasePrice()`).
- **Inventaire par nuit et calcul de tarification unifié (Étapes B & D) :**
  - Méthode `BookingPricing.calculateHotelStay(...)` : tarification séjour exacte par somme des nuits `[checkIn, checkOut[` sur le fuseau horaire `Africa/Casablanca`, validation de capacité adultes/enfants par chambre, validation du séjour minimum et plafond de séjour (`hotel.max.stay.nights` = 30 nuits).
  - Verrouillage pessimiste atomique `PESSIMISTIC_WRITE` (`FOR UPDATE`) sur `HotelRoomType` lors de la réservation avec comptage d'occupation par chevauchement sur `BookingItemRepository.findOverlappingBookings(...)` (statuts `PENDING` et `CONFIRMED`).
  - Filtrage des hôtels complets dans la recherche catalogue pour les dates et critères demandés.
- **Expérience Client et Réservation (Étape E) :**
  - Autocomplétion mixte dynamique (villes et noms d'établissements hôteliers) avec suggestions enrichies.
  - Dates par défaut intuitives : arrivée = demain, départ = surlendemain (+2 nuits).
  - Validation stricte de la durée maximale de séjour (30 nuits) côté client et serveur.
  - Gestion des enfants avec sélecteurs dynamiques d'âge par enfant et règle stricte de $\ge 1$ adulte par chambre.
  - Fiche de détail hôtel (`frontend/offre.html` / `frontend/js/app.js`) : affichage structuré des types de chambres disponibles avec caractéristiques complètes (surface, literie, repas, capacité), calcul dynamique du total du séjour en temps réel lors du changement de dates ou de nombre de chambres, et bouton « Choisir cette chambre ».
  - Filtres catalogue avancés : classement par étoiles, formules de repas (`ROOM_ONLY`, `BREAKFAST`, `HALF_BOARD`, etc.), équipements hôteliers (`WIFI`, `SWIMMING_POOL`, etc.) et puces de filtres actifs synchronisées.
  - Panier et Réservation par nuit : transfert précis de `roomTypeId`, `checkInDate`, `checkOutDate`, `rooms` et `travelCriteria` normalisé au panier et à la commande.
  - Formulaire Fournisseur : gestion de l'activation/désactivation des chambres sans suppression et saisie des prix de saison et séjour minimum par période.

### Modifié
- **Script de migration idempotent V16** (`scripts/migrations/V16__hotel_rooms_and_pricing.sql`) et script de rollback `U16`.
- Configuration JPA `spring.jpa.hibernate.ddl-auto` passée à `validate` en environnement de développement (`application-dev.properties`).
- Formulaire fournisseur hôtel (`frontend/supplier/js/app.js`) enrichi pour saisir l'heure d'arrivée/départ, politiques, équipements et gestion dynamique des types de chambres.

---

## [Non publié] - 2026-11-10 (Revue des interfaces invité, client, fournisseur, agent et administrateur)

### Ajouté
- **Enrichissements et ergonomie du catalogue public :**
  - **Sélecteur de densité / taille de page :** ajout d'un menu déroulant `#page-size` proposant 8 (valeur par défaut ergonomique), 12 et 24 résultats par page (au lieu des 4 résultats fixes initiaux), avec recalcul instantané de la pagination intelligente.
  - **Bascule Vue Grille / Vue Liste :** boutons d'affichage `#view-switcher` dans la barre supérieure des résultats, basculant dynamiquement entre la vue liste classique et une vue en grille multi-colonnes (`.view-grid`) responsive (cartes réorganisées verticalement avec hauteur uniforme et boutons alignés) ; persistance du choix utilisateur dans `localStorage` (`atlas-catalog-view`).
  - **Badges de catégorie avec icônes sur chaque carte de résultat :** affichage d'une pastille visuelle stylée (`.category-badge`) portant l'icône SVG du service (lit pour hôtel, avion pour vol, voiture pour location, taxi pour transfert, boussole pour excursion) et son nom pour identifier immédiatement le type d'offre.
  - **Chips de filtres actifs amovibles :** bandeau `#active-filters` au-dessus de la liste de résultats affichant chaque filtre actif sous forme de pastille interactive avec bouton de suppression individuelle (`✕`) ou bouton global « Effacer tout ».
  - **Compteurs dynamiques par catégorie :** mise à jour en temps réel des badges de comptage dans la barre latérale pour chaque catégorie en fonction des autres filtres actifs (ville, budget maximum, disponibilité).
  - **Deep linking et synchronisation d'URL :** synchronisation bidirectionnelle sans rechargement (`history.replaceState`) de la page courante, de la taille de page, du mode d'affichage, du tri et des filtres (ville, prix max, types), avec prise en charge complète de la navigation historique du navigateur via l'événement `popstate`.
- **Lien « Toutes les offres »** dans la barre de navigation de toutes les pages publiques (premier élément, icône grille) : il ouvre `catalogue.html` sans filtre de type, alors que les cinq entrées de catégories ouvraient chacune un catalogue filtré et que rien ne menait au catalogue complet. Mis en surbrillance sur le catalogue non filtré ; la barre défile déjà horizontalement sur mobile.
- **Retour sur l'offre après connexion :** un invité qui clique sur « Ajouter au panier » ou « Réserver maintenant » est envoyé vers `connexion.html?redirect=…` avec un message d'invitation ; après connexion ou inscription, il retrouve la même offre avec ses dates et son nombre de voyageurs. Le paramètre `redirect` n'accepte qu'un nom de page du site.
- **Aide à la saisie du mot de passe compacte** (inscription, changement et réinitialisation) : 5 règles visibles, barre à 0/5 au départ, règles rares affichées seulement en cas de violation, texte pour lecteurs d'écran et `aria-describedby`.
- **Script `scripts/migrations/V15__remember_me_and_drop_consent.sql`** (idempotent) : ajoute `refresh_tokens.remember_me`, supprime `users.consent_at` et `users.consent_version`. Voir `docs/migrations.md`.
- **Tests :** `PasswordPolicyTest` (11 caractères refusés partout) et `SecurityPhase10Test.rememberMeChoiceSurvivesTokenRefresh` (cookies de session et persistants, avant et après rafraîchissement) : suite backend à **399 tests**.
- Registre des anomalies : `ANO-07` à `ANO-19` ; exigence `REQ-TRA-17` (consentement) retirée et tracée.

### Modifié
- **Positionnement du bouton favori sur les cartes de résultat :** le bouton favori `.fav-heart-btn` a été déplacé dans un conteneur dédié `.result-media` superposé en haut à droite de l'image de l'offre (comme sur Airbnb/Booking), éliminant tout chevauchement avec la colonne tarifaire (« À partir de » et prix) qui était masquée auparavant.
- **Panneau latéral de filtres fixe (sticky) & persistance d'affichage :** le panneau gauche de filtres `.filter-panel` est désormais fixé en défilement (`position: sticky; top: 20px; max-height: calc(100vh - 40px); overflow-y: auto;`) pour rester en permanence visible à l'écran lors du défilement des résultats de recherche, avec ascenseur discret. Suppression du masquage intempestif (`hidden = true`) lors de l'accès direct aux catégories via le menu (Vols, Hôtels, etc.) : le catalogue, les filtres latéraux et les résultats restent continuellement visibles sous le bandeau de recherche rapide.
- **Accueil :** bandeau d'avis et de médias, bandeau de réassurance, bandeau d'appel à l'action et séparateur décoratif retirés.
- **Pied de page :** réduit au logo et au lien de connexion (ou d'espace), aligné verticalement, sur toutes les pages ; slogan et mention « © 2026 … Conforme WCAG 2.1 AA » retirés ; pied de page des pages 404 et 500 retiré.
- **Page de connexion :** bandeau « Connexion sécurisée et chiffrée », ligne « Connectez-vous pour accéder à votre espace » et crédit photo retirés ; « Mot de passe oublié ? » placé sur la ligne de « Se souvenir de moi » ; champ mot de passe de l'inscription : placeholder simplifié.
- **Panier :** réservé aux clients ; le lien n'apparaît plus pour les invités ni pour les autres rôles.
- **Mot de passe :** minimum de 12 caractères appliqué dans l'interface (auparavant 10) et centralisé côté serveur dans `PasswordPolicy.MIN_LENGTH`.
- **Espace client (revue du 9 novembre) :**
  - Fiche de réservation (fenêtre « Voir ») : bloc « Paiement de la réservation » (bandeau jaune « MODE SANDBOX — aucun débit réel », carte « PAIEMENT #… », bouton « Historique et opérations »), commentaire « L’annulation client dépend du délai applicable… » et adresse e-mail à côté du nom retirés pour le client ; il ne reste que le statut de paiement déjà affiché dans la fiche et, tant que la réservation est à régler, le bouton « Payer maintenant ». Le bandeau sandbox reste sur la page de paiement. Les espaces fournisseur, agent et administrateur conservent le bloc complet (l'historique y donne accès aux opérations et remboursements).
  - Fiche de réservation, tous espaces : « Méthode » et « Paiement » sont deux éléments séparés (espace de 32 px) au lieu d'une ligne séparée par un point.
  - Tableau de bord : ligne « Du … au … · fuseau · actualisé le … », toutes les mentions « Période précédente : … » (avec ou sans « aucune base de variation »), bouton « Actualiser » (les boutons 7 jours, 30 jours et 12 mois rechargent déjà les données), panneaux « Mon prochain voyage » et « Notifications non lues » retirés ; la ligne de variation (« En hausse de … % ») est conservée ; « Mes dernières réservations » occupe toute la largeur (cinq colonnes visibles sans défilement ni retour à la ligne des statuts).
  - « Mes réservations » : surtitre « VOS VOYAGES ATLAS VOYAGE » et filtre « Tri » retirés (ordre inchangé : plus récentes d'abord, valeur par défaut du serveur).
  - Menu latéral : entrée « Notifications » retirée (la page reste accessible par la cloche, « Voir toutes les notifications ») ; « Mes favoris » placé après « Mon panier ».
  - Panier : sous-titre « Vérifiez les détails avant de poursuivre votre réservation. » et compteur d'articles (« 0 article ») retirés ; le bouton « Découvrir les offres » du panier vide, les boutons « Retour au catalogue » et l'ancienne route `?page=catalogue` ouvrent désormais le catalogue (`catalogue.html`) au lieu de l'accueil.
  - Ces retraits sont limités au rôle client : les tableaux de bord et la liste des réservations des autres rôles partagent le même code (`stats.js`, `bookings.js`) et sont inchangés. L'API `/api/stats/client` renvoie toujours `nextTrip` et `notifications`.
  - **Tailwind retiré de l'espace client** : le script `cdn.tailwindcss.com` n'est plus chargé par `client/index.html` (plus de dépendance à un CDN, et la page fonctionne hors ligne). Les classes utilitaires encore utilisées sont définies localement : `css/tickets.css` (module des tickets, limité à `.tk-ui`, valeurs identiques à celles de Tailwind) et `css/client.css` (`relative`, `hidden`, `p-8`, `text-center`, `text-slate-500`), avec une remise à zéro équivalente à celle de Tailwind (sélecteurs `:where()`, composants `av-*` exclus). Vérifié par comparaison de 23 états de l'espace client (tableau de bord, réservations et leur fiche, panier, favoris, tickets, profil, notifications, menus, version mobile) avant et après : aucun élément déplacé ni redimensionné ; seules différences, voulues : menu des devises lisible, texte blanc du lien d'évitement.
  - Captures `docs/assets/screenshots/client/01-dashboard.png` et `02-reservations.png` refaites avec une vraie session (l'ancienne capture du tableau de bord affichait « Statistiques indisponibles »).
- **Espace fournisseur (revue du 10 novembre) :**
  - **Tailwind retiré de l'espace fournisseur** (`ANO-15`) : le script `cdn.tailwindcss.com` et sa configuration ne sont plus chargés par `supplier/index.html`. Les 265 règles utilitaires réellement employées (couleurs « atlas » comprises, valeurs identiques à celles de Tailwind) sont dans `css/supplier-utilities.css`, chargé en dernier comme l'était la feuille injectée par le CDN, avec la même remise à zéro en `:where()` que l'espace client (composants `av-*` exclus). Vérifié par comparaison de 16 états (pages, fiche de réservation, fenêtre de nouveau ticket, menus, menu replié, mobile) avant et après : seules différences, voulues : menu des devises lisible (le bouton de l'en-tête reste un texte blanc) et texte blanc du lien d'évitement.
  - **Mêmes retraits que pour le client**, par une fonction `lean(role)` (clients et fournisseurs) dans `stats.js` et `bookings.js` : tableau de bord sans ligne de période, sans « Période précédente » ni « Actualiser » ; « Réservations reçues » sans surtitre ni filtre « Tri » ; fiche de réservation sans commentaire sur l'annulation, sans e-mail du client à côté du nom et sans bloc de paiement (le bouton « Payer maintenant » reste réservé au client) ; menu latéral sans « Notifications » (la cloche mène toujours à la page). Les rôles agent et administrateur sont inchangés.
  - **Tableau de bord :** les six cartes (offres actives, offres inactives, réservations de la période, réservations du mois, revenu, disponibilités à vérifier) sont remplacées par quatre : **Revenu de mes prestations**, **Réservations de la période**, **Panier moyen** (revenu ÷ réservations, « — » sans réservation) et **Offres actives** (« 2 sur 2 »). Panneaux « Disponibilités à vérifier » et « Activité récente » retirés ; « Dernières réservations reçues » est placé à côté de « Vos revenus sur six mois » (colonnes 4/7, montants et statuts sur une ligne). L'API `/api/stats/supplier` renvoie toujours les anciens champs.
  - Carte « Besoin d'aide ? » du menu latéral, encadré « Un changement de prix n'affectera jamais les réservations existantes » du formulaire d'offre et mention « Cette fiche contient uniquement vos prestations et les montants qui vous concernent. » de la fiche de réservation retirés.
  - L'écran « Calendrier des disponibilités » devient **« Périodes de disponibilité »** (il n'affiche pas de calendrier : une ligne par offre avec son état, son nombre de périodes et la période en cours ou la prochaine). L'entrée du menu reste « Disponibilités » ; la fenêtre d'administration portant l'ancien titre est inchangée.
  - Message d'erreur des graphiques : « Réessayez en changeant de période » (le bouton « Actualiser » n'existe plus pour le client et le fournisseur).
  - **Données de démonstration conservées :** les 55 périodes de 2 heures (toutes passées) créées par `StatsDemoSeeder` pour l'historique `DEMO-STATS-…` ne peuvent pas être supprimées sans supprimer les 55 réservations de démonstration qui les occupent (et le graphique de revenus qui en dépend).
- **Espace agent (revue du 10 novembre) :**
  - **Tailwind retiré de l'espace agent** : le script `cdn.tailwindcss.com` et sa configuration ne sont plus chargés par `agent/index.html`. Les 7 classes de la coque (`flex`, `hidden`, `items-center`, `gap-2`, `antialiased`, couleurs « atlas ») et la remise à zéro en `:where()` (composants `av-*` exclus) sont dans `css/agent-utilities.css`, chargé en dernier ; le module des tickets utilise ses utilitaires de `tickets.css`. Vérifié par comparaison de 9 états de l'espace agent (pages, fiche de réservation, version mobile) avant et après : aucun élément déplacé ni redimensionné ; seules différences, voulues : menu des devises lisible et texte blanc du lien d'évitement. **Plus aucune page du site ne charge Tailwind** (l'espace administrateur et les pages publiques n'en ont jamais chargé).
  - **Mêmes retraits que pour le client et le fournisseur** (`lean(role)` inclut désormais l'agent dans `stats.js`, `bookings.js` et `payments.js`) : tableau de bord sans ligne de période, sans « Période précédente » ni « Actualiser » ; « Réservations » sans surtitre ni filtre « Tri » ; fiche de réservation sans commentaire sur l'annulation, sans e-mail à côté du nom et sans bloc de paiement ; menu latéral sans « Notifications » (la cloche mène toujours à la page). Le paiement à l'arrivée s'encaisse depuis « Paiements à l'arrivée » ; le remboursement reste réservé à l'administrateur (API inchangée).
  - **Même coque que l'espace fournisseur :** en-tête bleu pleine largeur (menu, logo, devise, cloche, compte) et menu latéral sombre sous l'en-tête, titré « ESPACE AGENT » ; le fil d'Ariane et le champ de recherche de l'en-tête (décoratif : il n'avait aucun comportement) sont retirés, ainsi que le bloc utilisateur du bas du menu.
  - **Menu du compte :** un clic sur le nom ouvre un menu (Tableau de bord, Réservations, Paiements à l'arrivée, Tickets de support, Mon profil, Déconnexion) au lieu d'ouvrir le profil, comme dans l'espace client ; le bouton de déconnexion de l'en-tête est retiré. Le menu se ferme au choix d'une entrée, au clic extérieur et à l'ouverture de la cloche.
  - **Tableau de bord :** panneau « Tickets ouverts — Bientôt disponible » retiré (l'API `/api/stats/agent` renvoie toujours `tickets`).
  - **Réservations :** filtre « Client (nom ou email) » retiré pour l'agent (la recherche « Référence ou client » couvre déjà le nom).
  - **Paiements à l'arrivée :** bandeau « MODE SANDBOX — aucun débit réel » retiré de la liste et du détail ; le détail n'affiche plus « Historique immuable » (la requête `/events` n'est plus émise pour l'agent) mais garde le reçu et le bouton « Encaisser ». L'onglet « Historique d'encaissement » est conservé.
  - **Tickets :** cartes de statistiques (ouverts, en cours, résolus, urgents, total) retirées de la file de traitement ; les notes internes ne sont plus affichées dans un cadre orange pointillé avec bandeau « 🔒 NOTE INTERNE — VISIBLE ÉQUIPE UNIQUEMENT » mais sur fond neutre avec le libellé « Note interne » (styles limités à l'espace agent ; l'administrateur est inchangé).
- **Espace administrateur (revue du 10 novembre) :**
  - **Mêmes retraits que pour les autres espaces** (`lean(role)` inclut désormais l'administrateur : plus aucun rôle n'affiche les anciennes versions) : tableau de bord sans ligne de période, sans « Période précédente » ni « Actualiser » ; « Réservations » sans surtitre ni filtre « Tri » ; fiche de réservation sans commentaire sur l'annulation, sans e-mail du client à côté du nom et sans bloc de paiement (les remboursements et encaissements se font depuis la page « Paiements ») ; le bouton « Payer maintenant » reste réservé au client. Le menu latéral de l'administrateur n'avait pas d'entrée « Notifications » (la cloche mène à la page).
  - **Tableau de bord :** trois cartes (Utilisateurs, Chiffre d'affaires TTC, Panier moyen confirmé) au lieu de six ; graphique « Chiffre d'affaires » et panneaux « Codes promo à surveiller » et « Points d'attention » retirés ; titre de page « Tableau de bord » masqué (il doublait « Vue d'ensemble de l'agence »). L'API `/api/stats/admin` renvoie toujours `revenue.series`, `promoCodes` et `alerts` (contrat inchangé). Le panneau « Exporter les données » est conservé.
  - **Coque :** champ de recherche de l'en-tête retiré (décoratif : aucun code ne le lisait) ; mention « ESPACE ADMINISTRATEUR » déplacée de l'en-tête vers le haut du menu latéral, comme « ESPACE AGENT » ; menu du compte : Tableau de bord, Réservations, Paiements, Tickets de support, Mon profil, Déconnexion (« Mon profil » et « Changer le mot de passe » ouvraient la même page).
  - **Réservations :** filtre « Client (nom ou email) » retiré pour l'agent et l'administrateur (la recherche « Référence ou client » couvre déjà le nom). Dans la fiche d'une réservation à confirmer, l'invitation à « finaliser votre paiement sandbox » n'est plus affichée qu'au client.
  - **Paiements :** bandeau « MODE SANDBOX — aucun débit réel » retiré de la liste et du détail ; le détail n'affiche plus « Historique immuable » (la requête `/events` n'est plus émise pour l'administrateur) mais garde le reçu et les boutons « Rembourser » et « Encaisser ».
  - **Tickets :** cartes de statistiques retirées (l'interface n'appelle plus `/api/tickets/stats`, endpoint inchangé) ; notes internes sur fond neutre avec le libellé « Note interne » (sans cadenas), comme pour l'agent.
  - **Paramètres globaux :** encadré « Règles de la plateforme » (titre, texte d'introduction et avertissement) retiré, les sections occupent toute la largeur ; la page ne présente plus que les six paramètres gérés par le serveur (voir `ANO-20`) : les lignes « Alerte de fin de disponibilité » et « Nombre maximum de lignes au panier », sans paramètre correspondant, sont retirées.
  - **Script `scripts/phase5_browser_check.mjs`** adapté au tableau de bord administrateur (bouton « Actualiser » et graphique à 12 barres retirés, six cartes devenues trois) ; non rejoué (Playwright et backend isolé requis).
- **Documentation :** manuel Visiteur réécrit avec de nouvelles captures, règles métier (§3.1, §6), matrice de traçabilité, cahiers de recette, registre des anomalies, rapport et décision de recette (addendums), état des traductions, accessibilité, README, data dictionary (régénéré), manuel Administrateur (tableau de bord, navigation, réservations, paiements, tickets, paramètres), collection Postman (paramètres). Les corrections d'erreurs antérieures de la documentation figurent ci-dessous.

### Supprimé
- **Case « Je voyage pour le travail » dans la recherche Hôtels & Riads :** retrait de la case à cocher `workTrip` dans le bandeau de recherche d'hôtels et suppression des règles CSS mortes associées (`.hotel-work-trip`).
- Pages `a-propos.html`, `contact.html`, `faq.html`, `cgu.html`, `confidentialite.html`, leurs liens et leurs dictionnaires i18n (`faq`, `contact`, `legal` ; 19 → 16 namespaces), ainsi que les clés devenues inutiles (`common.footer`, `home.socialProof`).
- **Consentement à l'inscription :** case à cocher, champ `consent` (et son `@AssertTrue`), `consentAt` / `consentVersion` (entité, inscription, export RGPD) et leurs colonnes. L'endpoint `/api/contact` est conservé mais n'a plus d'écran.
- Panier invité stocké dans `localStorage` (`atlas-cart`).
- Règles CSS mortes des sections retirées de l'accueil (`.trust*`, `.feature-banner*`, `.social-proof`, `.sp-*`, `.zellige-divider`) : 26 règles de `frontend/css/style.css`. Les gabarits et images zellige, utilisés ailleurs, sont conservés. Vérifié par empreinte de mise en page : accueil, catalogue, offre, panier, 404 et 500 identiques avant et après, à 1280 et 390 px.
- **Nettoyage du dépôt (9 novembre 2026) :**
  - Fichiers inutilisés supprimés : `frontend/images/zellige-vrai.webp` (250 Ko), `docs/design/screenshots/before/test.png` (1 Mo, capture parasite), `CartItemRepository` (aucun usage), `frontend/js/mock/demo-data.js` (exposait `AtlasMockData`, que rien ne lisait ; ses 4 balises `<script>` retirées) et la page de démonstration `frontend/design-system/index.html` (non liée).
  - Doublons de migrations supprimés : `docs/legacy-migrations/` (9 scripts strictement identiques à ceux de `legacy-sql`) et `backend/scripts/migrations/` (4 scripts dont le SQL est équivalent à `scripts/migrations/V3` à `V6`). L'archive `docs/legacy-sql/` devient `docs/archive/sql-historique/`, avec un README corrigé (l'ancien annonçait à tort des migrations Flyway V1 à V10). `docs/migrations.md` pointe désormais vers `scripts/migrations/`.
  - **Documents archivés** dans `docs/archive/`, avec bannière « non maintenu » et liens corrigés : `ETAT_COMPLET_PROJET.md` et les rapports des phases 1 à 6, 9 et 10. L'état courant se lit dans ce CHANGELOG, le README et les documents de référence de `docs/`.
- Scénario E2E `REC-INV-07` : **38 scénarios** au lieu de 39. `REC-INV-04` et `REC-AUT-01` sont réécrits pour contrôler le nouveau comportement.

### Corrigé
- **« Se souvenir de moi » sans effet côté serveur** (`ANO-08`) : la case est envoyée à l'API et le choix est conservé à chaque rotation du refresh token.
- **Minimum du mot de passe incohérent** (`ANO-07`) : l'interface acceptait 10 et 11 caractères, que l'API refusait.
- **Panier invité perdu silencieusement** (`ANO-09`).
- **Titre « Le Maroc vous attend. » de la page de connexion illisible** (texte foncé sur la photo sombre : le design system impose une couleur aux titres) : forcé en blanc.
- **Avis des voyageurs absents de la fiche d'offre** (`ANO-12`) : `frontend/js/shared/reviews.js` importait `{ Api }` depuis `js/core/api.js`, qui n'a aucun export (script classique définissant la constante `api`) ; le module échouait à son chargement et la section d'avis restait vide. L'import est retiré, le module utilise la constante globale `api`.
- **Marqueur de la carte Leaflet en 404** (`ANO-13`) : `marker-icon.png` et `marker-shadow.png` sont déplacés de `frontend/vendor/leaflet/` vers `frontend/vendor/leaflet/images/`, où Leaflet les cherche. Les deux corrections sont vérifiées dans Chrome (invité et client connecté) : aucune erreur JS, aucune réponse 404.
- **Bouton du panier vide déformé** (`ANO-14`) : la règle `.empty-state span` de `client.css` transformait le libellé de tout bouton d'un état vide en pastille de 64 px ; elle est limitée à `.empty-state > span`. Corrige aussi « Réessayer », « Retour au catalogue » et « Réinitialiser les filtres ».
- **Liste des réservations vide dans le formulaire de ticket du fournisseur** (`ANO-19`) : `js/core/tickets.js` appelait `/api/bookings?size=50` (périmètre client, 403 pour un fournisseur) ; le fournisseur appelle désormais `/api/bookings/supplier?size=50` et peut lier une réservation à son ticket (18 réservations proposées pour le compte de démonstration). Le formulaire n'est pas atteignable par l'agent (il ne crée pas de ticket).
- **Menu du sélecteur de devise illisible dans l'espace client** (`ANO-15`, texte blanc sur fond blanc) : cause levée en retirant Tailwind de cette page (son reset, hors de toute couche CSS, écrasait les styles du design system). **Même correction pour l'espace fournisseur le 10 novembre** (Tailwind retiré, voir ci-dessus). **Tailwind retiré aussi de l'espace agent le 10 novembre** ; l'espace administrateur et les pages publiques n'en ont jamais chargé.
- **« Réinitialiser » de la liste des réservations laissait le filtre de statut actif** (`ANO-16`) : le champ caché `status` est vidé. Code partagé : corrigé aussi pour les espaces fournisseur, agent et administrateur.
- **Écran des tickets de l'espace administrateur** : l'administrateur ne chargeant pas Tailwind, ses classes utilitaires n'avaient aucun effet (en-tête non aligné, couleurs d'introduction manquantes) ; les nouveaux utilitaires locaux de `tickets.css` lui donnent la mise en page prévue, identique à celle des espaces client et agent. Le tableau reste plus large que l'écran (défilement horizontal), comme avant.
- **Étoiles du module d'avis sans rôle** (`ANO-17`) : `role="img"` ajouté aux conteneurs d'étoiles (note moyenne et avis) de `js/shared/reviews.js` ; axe : 0 violation sur la fiche d'offre, avec et sans avis.
- **Accessibilité** (`ANO-11`) : nom accessible du sélecteur de devise (WCAG 2.5.3) ; audit axe-core rejoué, 0 violation sur 11 pages.
- Affichage de la clé brute `footer.slogan` dans le pied de page (clé i18n sans namespace) ; le pied de page n'utilise plus de traduction.
- Erreurs de la documentation : politique de mot de passe (4 classes obligatoires, et non « 3 sur 4 » ; liste noire de quelques dizaines d'entrées, et non 10 000), fonction `CartService.mergeCart()` citée mais inexistante, lien d'audit pointant vers un disque local, compteurs de traductions.
- **Paramètres globaux vides et non enregistrables** (`ANO-20`) : la page de l'administrateur lisait `key` / `value` alors que `/api/settings` renvoie `settingKey` / `settingValue`, et elle utilisait huit clés dont six n'existent pas côté serveur (`booking.cancellation.deadline.hours`, `payment.currency.default`, `platform.maintenance.*`…) : tous les champs s'affichaient vides et rien ne pouvait être enregistré. « Enregistrer tout » envoyait un tableau au lieu de `{ "settings": { clé: valeur } }`. La page lit désormais les champs et les clés du serveur (`booking.cancellation.hours`, `payment.cash.enabled`, `currency.default`, `offers.images.max`, `maintenance.enabled`, `maintenance.message`) ; vérifié dans Chrome (valeurs affichées, enregistrement et retour à la valeur d'origine). Aucun changement côté serveur.
- **Notifications (toasts) de l'espace administrateur en erreur** (`ANO-21`) : `showToast` écrivait dans `#toast-container`, absent de la page (qui contenait `#toast-root`) ; chaque confirmation ou message d'erreur levait une exception, et l'enregistrement d'un paramètre ne rafraîchissait plus la page. Le conteneur de `admin/index.html` est corrigé.
- **Tri et pagination intelligente du catalogue public** : l'attachement d'événement de pagination utilisait `document.querySelectorAll("[data-page]")`, qui incluait `<body data-page="catalogue">` et interceptait tout clic sur la page pour définir `page` à `NaN`, vidant instantanément la liste des résultats. Le sélecteur est désormais restreint à `#pagination button[data-page]` avec navigation complète : boutons « Précédent » (‹) et « Suivant » (›) avec désactivation aux bornes, gestion intelligente des points de suspension (`…`) dès que le nombre de pages dépasse 7, et mémorisation de la page. Le tri par pertinence restaure fidèlement l'ordre d'origine de la recherche, le changement de tri réinitialise la page à 1, la fiche résultat affiche la note moyenne (`averageRating`) et le nombre d'avis, les dates de l'accueil (`depart`, `retour`) sont prises en compte, et les boutons disposent d'états de survol et de focus accessibles.

### Connu / ouvert
- `ANO-10` : la langue est forcée en français et le thème en clair ; aucun sélecteur n'est affiché. Les fonctionnalités trilingue (FR/EN/AR, RTL) et thème sombre annoncées par la documentation ne sont donc pas accessibles dans l'interface (annotées dans le README et les guides).
- `ANO-18` : le script d'audit axe-core n'ouvre pas de session et utilise un identifiant d'offre inexistant : son « 0 violation sur 11 pages » ne couvre ni les espaces connectés (redirigés vers la page de connexion) ni la vraie fiche d'offre. Un balayage de l'espace client y trouve des défauts de contraste sur toutes les pages et deux listes sans nom accessible (tickets). README, `accessibilite.md` et la checklist technique précisent le périmètre ; en attente de décision.
- `ANO-22` : les exports CSV de réservations (`StatsCsvService`) utilisent « ; » sans ligne `sep=;` : sous un Excel dont le séparateur de liste est la virgule, tout le contenu tient dans la première colonne (correct sous un Excel en français). Les statuts (`CANCELLED`, `PARTIALLY_REFUNDED`) et les dates (ISO) sont des codes bruts. À arbitrer : ajouter `sep=;` (modifie le nombre de lignes contrôlé par `StatsIntegrationTest`) ou changer de séparateur. Les autres exports CSV (série du chiffre d'affaires, journal d'audit) n'ont pas été vérifiés.
- La campagne E2E complète n'a pas été rejouée depuis ces changements ; les captures de `docs/recette/preuves/` datent du 2 novembre.

---

## [1.17.0-rc1] - 2026-11-02 (Phase 17 : Recette Finale & Démonstration)

### Ajouté
- **Plan et méthodologie de recette complète :** Documentation détaillée dans `docs/recette/plan_de_recette.md` fixant les critères d'entrée/sortie, périmètres, risques et outils.
- **Matrice de traçabilité des exigences :** Traçabilité exhaustive des 52 exigences fonctionnelles et techniques dans `docs/recette/matrice_tracabilite.md`.
- **Cahiers de tests détaillés par rôle :** 7 cahiers dans `docs/recette/cas_de_test/` couvrant Invité (`invite.md`), Authentification (`auth.md`), Client (`client.md`), Fournisseur (`fournisseur.md`), Agent (`agent.md`), Administrateur (`admin.md`), et Transverses (`transverses.md`).
- **Campagne E2E Chromium automatisée :** Runner Puppeteer `e2e/recette/runner.mjs` exécutant 39 scénarios fonctionnels avec génération de 39 captures d'écran certifiées dans `docs/recette/preuves/` (taux de succès de 100.0%).
- **Outillage de vérification automatisée :**
  - Contrôle d'intégrité relationnelle et financière BDD (`scripts/recette/check_integrity.mjs`) validant 0 capacité négative, monnaie 100% MAD et 0 orphelin.
  - Détection de fausses données (`scripts/recette/find_mock_data.mjs`) certifiant 0 mock data sur 21 écrans.
  - Mesure du temps d'installation à froid (`scripts/recette/fresh_install_test.mjs`) validant 4,59s (< 10 min requis).
  - Réinitialisation démo idempotente express (`scripts/recette/reset_demo.mjs`) exécutée en 0,44s (< 2 min requis).
  - Orchestrateur global `npm run recette:all` (`scripts/recette/run_all.mjs`).
- **Dossier de démonstration 10 minutes :**
  - Scénario minuté minute par minute avec script oral exact (`docs/demo/scenario_10_min.md`).
  - Référentiel du jeu de données démo et licences Unsplash (`docs/demo/jeu_de_donnees_demo.md`).
  - 4 procédures de secours testées Plan B (`docs/demo/plan_b.md`).
  - Checklist opérationnelle du Jour J (`docs/demo/checklist_jour_j.md`).
  - FAQ d'anticipation de 18 questions techniques du jury (`docs/demo/questions_reponses.md`).
- **Gouvernance et certification :**
  - Registre d'anomalies qualifié (`docs/recette/registre_anomalies.md`).
  - Checklist technique exhaustive (`docs/recette/checklist_technique.md`).
  - Cahier des vérifications humaines obligatoires (`docs/recette/humain_a_realiser.md`).
  - Procès-verbal de décision officielle **GO SOUS CONDITIONS** (`docs/recette/decision_go_no_go.md`).
  - Rapport final de recette (`docs/recette/rapport_final_recette.md`).

### Corrigé
- **Collision de clé unique SQL sur Chefchaouen (ANO-04) :** Correction de la méthode `seedCity()` dans `DataSeeder.java` pour combiner `findByNormalizedName` et `findByNameIgnoreCase`, résolvant l'échec de démarrage sur base existante avec test de non-régression validé.

---

## [1.15.0] - 2026-11-01 (Phase 15 : Documentation & Docs-as-Code)

### Ajouté
- **Portail central de documentation :** Création de `docs/README.md` avec plan d'accès par persona et conventions rédactionnelles (`conventions_documentation.md`).
- **Contrat OpenAPI 3.0.3 complet :** Fichier `docs/api/openapi.yaml` couvrant les **126 endpoints REST** réels extraits du code, avec schémas de données et guide d'intégration HTTP (`docs/api/guide_api.md`).
- **Catalogue des codes d'erreur :** Inventaire exhaustif des 58 codes applicatifs stables (`docs/api/codes_erreur.md`).
- **Collection Postman v2.1 synchronisée :** 18 dossiers, 181 requêtes avec assertions automatiques (`docs/postman/AtlasVoyage.postman_collection.json`) et environnements dev/prod sécurisés.
- **Architecture logicielle & ADRs :** Document d'architecture C4, diagramme Entité-Relation Mermaid de 40 entités JPA, dictionnaire de données complet, 4 diagrammes de flux et 10 décisions d'architecture MADR (`docs/adr/`).
- **Manuels d'exploitation :** Suite opérationnelle dans `docs/exploitation/` (configuration, déploiement systemd/nginx, sauvegardes, supervision Actuator, runbooks d'incidents et calendrier de maintenance).
- **Manuels utilisateurs par rôle :** 6 guides illustrés dans `docs/manuel/` avec captures d'écran automatisées pour Invité, Client, Fournisseur, Agent et Administrateur.
- **Gouvernance & Fichiers communautaires :** `CONTRIBUTING.md`, `CHANGELOG.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md` et templates GitHub.
- **Outillage d'assurance qualité Docs-as-Code :** Scripts d'extraction et de validation automatique des liens, Mermaid et endpoints (`npm run docs:check`).

---

## [1.14.0] - 2026-10-31 (Phase 14 : Internationalisation & Devises)

### Ajouté
- Prise en charge trilingue complète : Français (`fr`, référence), Anglais (`en`), Arabe (`ar` avec RTL complet).
- Moteur i18n Vanilla JS sans compilation avec support des 6 formes grammaticales de pluriels arabes via `Intl.PluralRules`.
- 19 namespaces JSON traduits à 100% (`frontend/locales/`).
- Module de devises indicatives (EUR, USD, GBP) avec règle d'or financière MAD stricte (débits 100% en Dirhams).
- Entités JPA `OfferTranslation` et `CityTranslation` pour le contenu multilingue dynamique.

---

## [1.12.0] - 2026-10-30 (Phase 12 : Design System, UX, A11y & Composants)

### Ajouté
- Design system complet avec architecture CSS `@layer` et tokens `--av-*`.
- Palette de couleurs marocaines (Bleu Majorelle, Ambre, Terre Cuite).
- Conformité d'accessibilité certifiée **100% WCAG 2.1 AA** (0 violation sur 14 pages auditées par axe-core).
- Tunnel de réservation interactif en 4 étapes (`av-stepper`).
- Visionneuse plein écran accessible (`lightbox.js`) et carte Leaflet 1.9.4 auto-hébergée.
- Module complet d'avis et notations clients vérifiés après séjour (`Review`) avec modération admin et réponse fournisseur.

---

## [1.10.0] - 2026-10-29 (Phase 10 : Sécurité OWASP Top 10 & Robustesse)

### Ajouté
- Authentification par cookies `HttpOnly`, `Secure`, `SameSite=Lax` (zéro token dans Web Storage).
- Refresh token opaque avec rotation et détection de rejeu révoquant toute la famille de jetons.
- Protection CSRF double-submit avec en-tête `X-XSRF-TOKEN`.
- Rate limiting Bucket4j (HTTP 429 Retry-After) et verrouillage de compte (15 min / 5 échecs).
- Politique de mots de passe stricte (min 12 caractères, liste noire).
- Module RGPD / Loi marocaine 09-08 (export de données personnelles et droit à l'oubli).

---

## [1.9.0] - 2026-10-28 (Phase 9 : Nettoyage des Incohérences & Consolidation)

### Modifié
- Élimination définitive du champ statique hérité `stock` au profit exclusif de `OfferAvailability`.
- Enrichissement de l'entité `City` (pays, aéroport, géocodage Open-Meteo résilient).
- Factorisation des utilitaires Frontend communs (`dom.js`, `format.js`, `toast.js`).

---

## [1.8.0] - 2026-10-27 (Phase 8 : Favoris, Audit & Paramètres)

### Ajouté
- Module Favoris persistant pour les clients.
- Journal d'audit immuable (*append-only*) traçant les événements sensibles avec export CSV.
- Module de configuration globale avec cache atomique et mode maintenance HTTP 503.

---

## [1.7.0] - 2026-10-26 (Phase 7 : Billetterie de Support)

### Ajouté
- Module Tickets de support client/agent/admin avec fil de discussion persistant et notifications temps réel.

---

## [1.6.0] - 2026-10-25 (Phase 6 : Profils, Sécurité & Médias)

### Ajouté
- Profils complets pour les 4 rôles avec informations légales fournisseurs.
- Gestion du téléversement d'avatars et photos avec validation MIME stricte et quotas.

---

## [1.5.0] - 2026-10-24 (Phase 5 : Statistiques & Tableaux de Bord)

### Ajouté
- Quatre dashboards statistiques réels avec graphiques Chart.js et exports comptables CSV.

---

## [1.4.0] - 2026-10-23 (Phase 4 : Notifications & Messagerie)

### Ajouté
- Cloche de notifications in-app, gestion des préférences et support SMTP multipart optionnel.

---

## [1.3.0] - 2026-10-22 (Phase 3 : Paiements Sandbox & Espèces)

### Ajouté
- Paiement carte bancaire sandbox avec idempotence HTTP (`Idempotency-Key`).
- Encaissement des règlements en espèces au guichet par les agents.
- Webhook sécurisé par signature HMAC-SHA256.

---

## [1.2.0] - 2026-10-21 (Phase 2 : Réservations & Vouchers)

### Ajouté
- Réservations transactionnelles atomiques avec verrouillage de capacité.
- Génération de bons d'échange (vouchers) PDF avec QR code signé cryptographiquement.
- Barème d'annulation automatisé (48h / 24h).

---

## [1.1.0] - 2026-10-20 (Phase 1 : Fondations Applicatives)

### Ajouté
- Architecture Single Table Inheritance pour les 5 catégories d'offres touristiques.
- Catalogue public unique, recherche multi-critères, panier connecté et packages multi-offres (bundles).
