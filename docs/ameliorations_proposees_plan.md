# Plan d'implémentation — Améliorations proposées par le groupe reviewer

> **Objet :** Plan phasé d'implémentation des six améliorations proposées par le groupe Aymane El ouazzani Touhami & Amine El Hauari après revue du projet Atlas Voyage.
> **Public visé :** Équipe Atlas Voyage (Taha Essamit & Achraf Es-serrar), chef de projet.
> **Date :** 30 novembre 2026
> **Statut :** 📋 Proposition — à arbitrer avant lancement des sprints.

---

## 1. Synthèse

Six axes d'amélioration ont été relevés par le groupe reviewer. Ce document les traduit en lots livrables, chacun découpé en phases (A, B, C…), avec portée, risques et points à trancher avant implémentation. Une proposition de séquencement global est donnée en section 8.

| # | Amélioration | Charge estimée | Sprint cible |
|:-:|---|:-:|:-:|
| 1 | Gestion des horaires et des packs | ~1 semaine | S2 |
| 2 | Suspension des utilisateurs avec des réservations | ~1,5 semaine | S5 |
| 3 | Amélioration de la réservation de taxis | ~1 semaine | S3 |
| 4 | Suppression du paiement échelonné pour les agents | ~0,5 jour | S1 |
| 5 | Calcul du chiffre d'affaires réel (commissions) | ~1,5 semaine | S4 |
| 6 | Gestion des informations personnelles par l'administrateur | ~2 jours | S1 |

**Charge totale indicative :** 5 à 6 semaines de développement.

---

## 2. Amélioration #1 — Gestion des horaires et des packs

### 2.1 Contexte

Les packs regroupent aujourd'hui un vol et une excursion (offres à date fixe). Plusieurs transitions d'état sur les offres composantes ne se propagent pas correctement aux packs :

- Un changement d'horaire d'un vol embarqué dans un pack n'affiche pas le bandeau « Accepter / Annuler sans frais » sur la réservation de pack (seule la réservation de vol individuelle le propose).
- L'annulation d'un départ d'excursion annule les réservations directes mais un pack qui le référence reste visible au catalogue.
- La disponibilité d'un pack est calculée à l'affichage et peut devenir caduque entre la fiche et le paiement (une des deux prestations se vide).
- La « date » publique d'un pack est dérivée du premier départ d'excursion à venir ; elle ne se recalcule pas si ce départ disparaît.

### 2.2 Phases

- **Phase 1A — Audit (0,5 jour).** Cartographier toutes les transitions d'état sur un vol ou un départ d'excursion susceptibles d'invalider un pack : changement d'horaire, vol retiré, départ annulé, sièges/places sous le besoin du pack, modération / désactivation. Livrable : table de décision.
- **Phase 1B — Cascade des composantes.** Lorsqu'un vol attaché à un pack subit un changement d'horaire ou un retrait, lever le même bandeau `scheduleChangedAt` sur la réservation de pack (accepter la nouvelle heure / annuler sans frais). Lorsqu'un départ d'excursion est annulé, annuler la réservation de pack avec le même motif et la même notification.
- **Phase 1C — Disponibilité à la lecture.** `GET /api/bundles/{id}` et le catalogue public « Packs » doivent recalculer la jouabilité à partir de l'état live des composantes (sièges restants × voyageurs, places restantes × voyageurs) et masquer / griser les packs dont une composante devient indisponible. Rejeter la création de réservation (`POST /api/bookings`) si une jambe est devenue indisponible, avec un message précis.
- **Phase 1D — Rafraîchissement de la date de pack.** Lorsque le départ d'excursion « ancre » d'un pack est annulé, repiquer automatiquement le départ suivant valide ou marquer le pack « sans départ » et le masquer jusqu'à ce que l'agent réaffecte un départ.
- **Phase 1E — Tests.** Tests d'intégration couvrant chaque ligne de la table de décision produite en 1A.

### 2.3 Risques et dépendances

- Les packs payés en ligne dont une composante est annulée doivent passer par le remboursement automatique déjà en place — vérifier que le déclencheur se lève.
- La remise `pack_discount` (financée par Atlas) ne doit pas être oubliée lors de la recomposition d'un pack.

### 2.4 Point à trancher

> Lorsqu'un vol dans un pack subit un changement d'horaire, le bandeau proposé au client porte-t-il sur **le pack entier** (accepter ou annuler les deux jambes ensemble) ou **uniquement la jambe vol** ?

---

## 3. Amélioration #2 — Suspension des utilisateurs avec des réservations

### 3.1 Contexte

L'état « suspendu / archivé » bloque la connexion et les nouvelles actions, mais il n'existe pas de politique explicite pour les réservations en cours. L'administrateur doit choisir en toute connaissance de cause, pas laisser des réservations orphelines.

### 3.2 Phases

- **Phase 2A — Matrice de politique (0,5 jour).** Une ligne par rôle × état de réservation × propriété. Pour chaque case : *laisser aller à son terme*, *annuler + rembourser*, *réaffecter le fournisseur*, *refuser la suspension*.
- **Phase 2B — Prévisualisation avant suspension.** Avant confirmation, afficher : réservations actives en tant que client, réservations reçues en tant que fournisseur, tickets ouverts, packs ouverts pour un agent. Exiger une décision par bloc.
- **Phase 2C — Suspension d'un fournisseur.** Geler ses offres contre toute nouvelle réservation (`active=false`), notifier les clients existants et offrir à l'admin : « annuler + rembourser toutes les réservations à venir » ou « laisser le fournisseur honorer ses prestations puis suspendre après la dernière ». La réaffectation à un autre fournisseur est hors scope sauf besoin explicite.
- **Phase 2D — Suspension d'un client.** Options : « laisser les réservations payées à venir aboutir (voucher et arrivée restent valides) » ou « annuler + rembourser tout ». Défaut recommandé : la première — perdre les vacances payées d'une personne pour un litige est disproportionné.
- **Phase 2E — Suspension d'un agent.** Réaffecter ses tickets ouverts (s'appuyer sur la règle du responsable unique déjà en place), bloquer ses packs contre toute nouvelle réservation ; les réservations existantes restent valides.
- **Phase 2F — Notifications et audit.** Nouvelle action d'audit `USER_SUSPENDED` avec la politique choisie par bloc ; notifications à chaque client / fournisseur concerné.
- **Phase 2G — Tests.**

### 3.3 Risques et dépendances

- Touche le flux de remboursement à l'échelle — s'assurer que l'annulation en masse reste dans le modèle transactionnel `payment_events`.
- La suspension d'un fournisseur hôtelier avec arrivées du jour doit être traitée avec soin (pas de check-in bloqué en Réception).

### 3.4 Point à trancher

> Pour un fournisseur suspendu, le défaut est-il *annuler + rembourser les réservations à venir* ou *honorer puis suspendre après la dernière prestation* ?

---

## 4. Amélioration #3 — Amélioration de la réservation de taxis

### 4.1 Contexte

La demande est ambiguë dans le document source : *« améliorer la définition des trajets et la localisation des taxis »*. Trois interprétations sont possibles :

- **(a)** Points de prise en charge / dépose nommés et géolocalisés par offre (fournisseur-curated).
- **(b)** Sélecteur cartographique libre sur le formulaire de réservation qui renvoie une adresse + lat/lng.
- **(c)** Position live des véhicules (probablement hors scope projet).

### 4.2 Phases

- **Phase 3A — Clarification (demi-page de spécification).** Arbitrer entre (a), (b), ou les deux conjointement avec le groupe reviewer. Recommandation : (a) comme socle, (b) en option.
- **Phase 3B — Modèle de données.** Nouvelle table `offer_stops` : `offer_id`, `label`, `kind` (pickup / dropoff / both), `latitude`, `longitude`, `address`. Variante libre : ajouter `pickup_lat/lng/address` et `dropoff_lat/lng/address` sur `bookings`.
- **Phase 3C — UI fournisseur.** Nouvelle étape dans l'assistant d'offre transfert : « Points de prise en charge » avec carte Leaflet, ajouter / modifier / supprimer.
- **Phase 3D — UI client.** Fiche transfert : liste déroulante des points (ou sélecteur cartographique libre) pour les deux extrémités ; affichage des points choisis sur la carte de l'offre.
- **Phase 3E — Aval.** Voucher PDF, fiche imprimée fournisseur, vue « Réception » du jour : impression du point exact + lien GPS (`geo:` ou Google Maps).
- **Phase 3F — Tests.**

### 4.3 Risques et dépendances

- L'usage de Leaflet avec les tuiles OSM reste correct à faible trafic. Un autocomplete d'adresse implique un fournisseur de geocoding (Nominatim gratuit est limité en débit) — à arbitrer en phase 3A.
- Migration de script : `V26__offer_stops.sql`.

### 4.4 Point à trancher

> Points de prise en charge **curatés** par le fournisseur, **sélecteur cartographique libre** pour le client, ou les deux ?

---

## 5. Amélioration #4 — Suppression du paiement échelonné pour les agents

### 5.1 Contexte

Opération chirurgicale : retirer l'option « paiement échelonné » du flux guichet ; la conserver pour le libre-service client s'il existe.

### 5.2 Phases

- **Phase 4A — Localisation (30 min).** Grep sur `échelonné` / `installment` / `schedule` dans `frontend/agent/`, les parcours guichet (`isGuichet` / `clientId`) et `PaymentService`.
- **Phase 4B — Frontend.** Masquer le choix « échelonné » sur les flux `POST /api/bookings/for-client` et dans le modal de réservation agent.
- **Phase 4C — Backend.** Rejeter le type de paiement « échelonné » lorsque la réservation est créée par un acteur AGENT (ou sur `POST /api/payments/for-booking/...` par un agent). Validation à placer dans `PaymentService` pour couvrir le chemin initial et les tentatives.
- **Phase 4D — Audit et test.** Ajouter un test de rejet ; pas de migration nécessaire.

### 5.3 Risques

Minimes. Pas de migration, pas d'impact client.

---

## 6. Amélioration #5 — Calcul du chiffre d'affaires réel (commissions)

### 6.1 Contexte

Les statistiques admin affichent aujourd'hui le *montant brut des réservations*. Le groupe reviewer demande que le chiffre d'affaires de la plateforme soit calculé à partir de ses revenus réels : les commissions sur les réservations. C'est un travail de statistiques et de comptabilité, pas un changement tarifaire — les prix clients restent inchangés.

### 6.2 Phases

- **Phase 5A — Modèle de commission.** Granularité : taux global, par catégorie d'offre (vol 3 %, hôtel 10 %…), ou par contrat fournisseur (plus flexible). **Recommandation :** par catégorie avec surcharge par fournisseur.
- **Phase 5B — Schéma.** Table `commission_rates` (ou lignes de settings) + colonne instantanée `bookings.commission_amount`. Migration `V25__commission.sql` : rétro-calcul des bookings historiques sur les taux par défaut en vigueur pour la continuité des statistiques.
- **Phase 5C — Hook de création de réservation.** À chaque confirmation, calculer et persister `commission_amount = Σ (line_total × taux applicable)`. La remise `pack_discount` étant financée par Atlas, la commission se calcule sur le **montant perçu par le fournisseur** (tarif plein), pas sur le montant client après remise — à confirmer en point 6.5.
- **Phase 5D — Tableau de bord admin.** Nouveau KPI « Chiffre d'affaires plateforme (commissions) » aux côtés de l'existant « Volume des réservations ». Graphiques séparés. Les réservations annulées / remboursées soustraient leur commission.
- **Phase 5E — Tableau de bord fournisseur.** Optionnel : afficher « net après commission » par réservation. Priorité basse.
- **Phase 5F — Page de réglage admin.** CRUD des taux par catégorie et des surcharges par fournisseur, avec audit (`COMMISSION_RATE_UPDATED`).
- **Phase 5G — Tests + CLI de recalcul** ponctuel des lignes historiques après tout changement de taux.

### 6.3 Risques et dépendances

- Toute modification du modèle de rémunération doit être expliquée publiquement aux fournisseurs — prévoir une page de documentation ou un message dans leur espace.
- Les seeders de démonstration (`npm run demo:seed`) doivent recevoir des taux cohérents pour que les KPI aient du sens à la présentation.

### 6.4 Point à trancher

> La commission porte-t-elle sur le **montant perçu par le fournisseur** (ignorant la remise pack financée par Atlas) ou sur le **montant payé par le client** ? Granularité : taux par catégorie avec surcharge fournisseur, ou plus simple ?

---

## 7. Amélioration #6 — Gestion des informations personnelles par l'administrateur

### 7.1 Contexte

Retirer à l'administrateur la possibilité de modifier directement l'adresse e-mail et le mot de passe d'un utilisateur. L'admin peut toujours *déclencher* les flux en libre-service (lien de réinitialisation du mot de passe, confirmation de changement d'e-mail) au nom de l'utilisateur.

### 7.2 Phases

- **Phase 6A — Audit (30 min).** Lister tout endpoint admin qui touche `users.email` ou `users.password_hash` (vraisemblablement `PUT /api/admin/users/{id}`).
- **Phase 6B — Backend.**
  - Retirer `email` et `password` du DTO de mise à jour admin ; renvoyer 400 si présents.
  - Ajouter `POST /api/admin/users/{id}/password-reset` → envoie le lien standard de réinitialisation à l'adresse courante. Action d'audit `ADMIN_TRIGGERED_PASSWORD_RESET`.
  - Ajouter `POST /api/admin/users/{id}/email-change` (corps : `newEmail`) → envoie un lien de confirmation à la **nouvelle** adresse ; le changement s'applique seulement quand l'utilisateur clique. Audit `ADMIN_TRIGGERED_EMAIL_CHANGE`.
  - La suppression définitive d'un utilisateur reste traitée à part.
- **Phase 6C — Frontend (espace admin).** Remplacer les champs e-mail et mot de passe sur la fiche utilisateur par deux boutons : « Envoyer un lien de réinitialisation du mot de passe » et « Proposer un changement d'e-mail ». L'e-mail actuel reste affiché en lecture seule.
- **Phase 6D — Tests + mise à jour documentaire.** Note dans `README.md` §7 : l'admin ne peut plus récupérer un utilisateur sans accès à son e-mail.

### 7.3 Risques

- **Verrouillage utilisateur :** si une personne perd l'accès à son e-mail, l'admin ne peut plus réécrire directement l'adresse. Une porte de sortie (ticket support + intervention manuelle en base, consignée dans l'audit) doit être décidée dès maintenant et documentée.

### 7.4 Point à trancher

> Une porte de sortie officielle est-elle prévue pour un utilisateur ayant perdu l'accès à son e-mail, ou strictement « il contacte le support, le support n'a pas de raccourci non plus » ?

---

## 8. Séquencement global proposé

| Sprint | Durée | Lots | Justification |
|:-:|:-:|---|---|
| **S1** | 3–4 jours | #4 Échelonné + #6 Données personnelles | Petits lots, confinés, valeur élevée en confiance et sécurité. À livrer en premier. |
| **S2** | ~1 semaine | #1 Horaires & packs | Corrige une classe de bugs de correction qui continuera de surgir en démonstration tant qu'elle n'est pas traitée. |
| **S3** | ~1 semaine | #3 Taxis (après clarification 3A) | Pur travail fonctionnel, sans impact aval sur la facturation. |
| **S4** | ~1,5 semaine | #5 Commissions | Refonte schéma + statistiques ; impact sur les seeders de démonstration. |
| **S5** | ~1,5 semaine | #2 Politique de suspension | Touche remboursement, notifications, UI admin — plus sûr en dernier, une fois #5 stabilisé (les statistiques admin ne bougent plus sous elle). |

**Ordre de grandeur total :** 5 à 6 semaines de développement focalisé.

---

## 9. Points à trancher avant le lancement des sprints

1. **#1** — Bandeau de changement d'horaire sur un pack : porte-t-il sur le pack entier ou uniquement la jambe vol ?
2. **#2** — Défaut pour un fournisseur suspendu : annuler + rembourser à venir, ou honorer et suspendre après ?
3. **#3** — Points de prise en charge : curatés, libres sur carte, ou les deux ?
4. **#5** — Commission sur montant fournisseur ou sur montant client ? Granularité des taux ?
5. **#6** — Porte de sortie pour un utilisateur sans accès à son e-mail : existe-t-elle officiellement, ou pas ?

---

## 10. Références

- `CHANGELOG.md` — état courant de la plateforme (packs, remboursements automatiques, remise pack Atlas, politique d'annulation, etc.).
- `docs/api_endpoints.md` — endpoints existants à amender ou compléter.
- `docs/architecture.md` — modèle de données `bookings`, `offers`, `payment_events`.
- `docs/regles_metier.md` — politiques métier existantes à prolonger pour la suspension et le remboursement.
- `docs/securite/matrice_autorisations.md` — matrice RBAC à ajuster pour #6.
