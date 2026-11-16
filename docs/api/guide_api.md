# Guide d'Utilisation de l'API REST — Atlas Voyage

> **Objet :** Manuel d'intégration et de consommation de l'API REST pour les développeurs et partenaires tiers.  
> **Public visé :** Développeurs frontend, intégrateurs backend, partenaires commerciaux et testeurs QA.  
> **Dernière mise à jour :** 1er novembre 2026 | **Version de référence :** 3.0.0  
> **Statut :** ✅ Stable | **Propriétaire :** Équipe d'Ingénierie API

---

## 1. Vue d'Ensemble et URLs de Base

L'API Atlas Voyage est une API RESTful respectant les standards HTTP/1.1 et HTTP/2. Toutes les communications s'effectuent au format **JSON**, encodé en **UTF-8**.

| Environnement | URL de Base | Accès Swagger UI | Documentation OpenAPI |
| :--- | :--- | :--- | :--- |
| **Développement Local** | `http://localhost:8080` | `http://localhost:8080/swagger-ui.html` | `http://localhost:8080/v3/api-docs` |
| **Préproduction / Staging** | `https://api.example.ma` | Protégé par Basic Auth | `https://api.example.ma/v3/api-docs` |
| **Production** | `https://api.atlasvoyage.ma` | Désactivé | Privé (sur demande autorisée) |

---

## 2. Principes Financiers & Règles d'Échange

> ⚠️ **Règle d'or financière absolue :**
> Tous les prix affichés en base, les paniers, les factures et les transactions réelles sont **strictement calculés et débités en Dirhams Marocains (MAD TTC)**.
> Aucune transaction financière réelle n'est autorisée en devises étrangères.
> Les devises `EUR`, `USD`, `GBP` renvoyées par `/api/currencies/rates` sont fournies à titre **purement indicatif**.

---

## 3. Protocole d'Authentification & Sessions

L'API supporte deux mécanismes d'authentification compatibles :
1. **Cookies HTTP Sécurisés (Recommandé pour navigateurs) :**
   - Cookie d'accès : `atlas_access_token` (`HttpOnly`, `SameSite=Lax`, `Path=/`, durée : 15 min).
   - Cookie de rafraîchissement : `atlas_refresh_token` (`HttpOnly`, `SameSite=Lax`, `Path=/api/auth/refresh`, durée : 7 jours).
   - Cookie CSRF : `XSRF-TOKEN` (lisible par le client, à renvoyer dans l'en-tête `X-XSRF-TOKEN`).
2. **Jeton Bearer Authorization (Recommandé pour scripts / Postman / serveurs) :**
   - En-tête : `Authorization: Bearer <access_token>`.

### Flux d'authentification complet

```mermaid
sequenceDiagram
    autonumber
    actor Client as Navigateur / Client API
    participant API as Atlas Voyage Backend
    participant DB as Base de Données

    Client->>API: POST /api/auth/login { email, password, rememberMe }
    API->>DB: Vérification credentials + BCrypt (cost=12)
    API-->>Client: 200 OK + Set-Cookie (atlas_access_token, atlas_refresh_token, XSRF-TOKEN) + Body { user, token }
    
    Note over Client,API: Requêtes courantes authentifiées (15 minutes)
    Client->>API: GET /api/bookings (Cookie ou Authorization: Bearer)
    API-->>Client: 200 OK [ Données privées ]

    Note over Client,API: Expiration du jeton d'accès -> 401 Unauthorized
    Client->>API: GET /api/bookings
    API-->>Client: 401 Unauthorized { code: "UNAUTHORIZED" }

    Note over Client,API: Renouvellement transparent par Refresh Token
    Client->>API: POST /api/auth/refresh (Cookie atlas_refresh_token)
    API->>DB: Validation et Rotation du Refresh Token
    API-->>Client: 200 OK + Nouveaux jetons (Rotation stricte)

    Note over Client,API: Déconnexion révoquant la session
    Client->>API: POST /api/auth/logout
    API->>DB: Révocation immédiate en base
    API-->>Client: 200 OK + Déconnexion
```

---

## 4. Conventions d'Échange

- **Formats de date et heure :** Toutes les dates sont au format **ISO-8601 UTC** (`YYYY-MM-DDTHH:mm:ssZ`).
- **Précision monétaire :** Les montants monétaires sont des nombres décimaux à deux chiffres après la virgule (`BigDecimal`), toujours en MAD (ex: `1250.00`).
- **Pagination standard :**
  - Paramètres de requête : `page` (base 0, défaut 0), `size` (défaut 20, plafond strict à 100).
  - Format de réponse standardisé :
    ```json
    {
      "content": [ ... ],
      "page": 0,
      "size": 20,
      "totalElements": 48,
      "totalPages": 3,
      "last": false
    }
    ```
- **Tri sécurisé :** Seuls les champs explicitement autorisés par contrôleur peuvent être passés en paramètre `sort` (ex : `sort=createdAt,desc`). Tout tri non autorisé est rejeté avec un code `400 BAD_REQUEST`.
- **En-têtes recommandés :**
  - `Accept-Language: fr` (ou `en`, `ar`) pour recevoir les messages d'erreur et données localisées.
  - `X-Request-Id: <UUID>` pour assurer la traçabilité complète des requêtes dans les journaux d'audit.

---

## 5. Limitation de Débit (Rate Limiting)

L'API est protégée par un filtre d'étranglement par seau à jetons (Bucket4j) basé sur l'adresse IP et l'identité :
- **Endpoints d'authentification (`/api/auth/*`) :** Limité à **5 requêtes par minute** par adresse IP.
- **Endpoints généraux de l'API :** Limité à **100 requêtes par minute** par client.

En cas de dépassement, l'API répond immédiatement avec le code HTTP **`429 Too Many Requests`** accompagné de l'en-tête de repli :
```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
Retry-After: 45

{
  "timestamp": "2026-11-01T22:00:00Z",
  "status": 429,
  "code": "RATE_LIMIT_EXCEEDED",
  "message": "Trop de requêtes effectuées. Veuillez patienter 45 secondes avant de réessayer.",
  "requestId": "req-987654321"
}
```

---

## 6. Exemples `curl` Testés sur les Parcours Clés

### 6.1 Consulter la santé de l'API
```bash
curl -s -X GET "http://localhost:8080/api/status" \
  -H "Accept: application/json"
```
*Réponse attendue (200 OK) :*
```json
{
  "status": "UP",
  "version": "3.0.0",
  "timestamp": "2026-11-01T22:00:00Z"
}
```

### 6.2 Authentification Voyageur Client (Dev)
```bash
curl -s -X POST "http://localhost:8080/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "sarah.benali@example.com",
    "password": "password123",
    "rememberMe": true
  }'
```

`rememberMe` est facultatif (`true` par défaut) : à `true`, le cookie de rafraîchissement dure 7 jours ; à `false`, c'est un cookie de session. Le choix est conservé à chaque appel de `POST /api/auth/refresh`.
*Réponse attendue (200 OK) :*
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "user": {
    "id": 3,
    "email": "sarah.benali@example.com",
    "fullName": "Sarah Benali",
    "role": "CLIENT",
    "preferredLanguage": "fr",
    "preferredCurrency": "MAD"
  }
}
```

### 6.3 Rechercher des Offres Disponibles
```bash
curl -s -X GET "http://localhost:8080/api/offers/search?types=HOTEL&page=0&size=5" \
  -H "Accept-Language: fr"
```

Recherche hôtelière datée avec voyageurs : seuls les hôtels dont un type de chambre accueille les voyageurs
(adultes et enfants par chambre) **et** dispose d'assez de chambres libres chaque nuit, réservations existantes
déduites, sont renvoyés.
```bash
curl -s "http://localhost:8080/api/offers/search?types=HOTEL&startAt=2026-12-10T14:00:00&endAt=2026-12-12T12:00:00&adults=2&children=1&rooms=1"
```
Le détail du prix d'un séjour (nuit par nuit, prix de saison, séjour minimum, chambres libres) s'obtient par
`GET /api/room-types/{id}/quote?checkIn=2026-12-10&checkOut=2026-12-12&rooms=1&adults=2&children=1`.

Espace hôtelier (fournisseur propriétaire ou administrateur, JWT requis) :
- `GET /api/offers/{hotelId}/occupancy?from=2026-12-01&to=2026-12-15` : planning d'occupation — chambres ouvertes (`capacity`, `null` = fermé à la vente), réservées (`booked`) et prix de chaque nuit, par type de chambre (62 nuits au maximum).
- `GET /api/bookings/supplier?arrivalFrom=2026-12-01&arrivalTo=2026-12-07&roomTypeId=3` : réservations reçues filtrées par date d'arrivée et type de chambre. Chaque réservation expose `offerTypes` et `stay` (chambre, arrivée, départ, nuits, chambres, adultes, enfants) ; le détail ajoute `contactPhone` et `notes`.
- `PUT /api/room-types/{id}/nights` : corps `{ "from": "2026-12-01", "to": "2026-12-03", "action": "OPEN" | "CLOSE", "capacity": 5, "price": 1200, "minStayNights": 1 }` (nuits [from, to[ ; prix vide = tarif standard).
- `POST /api/bookings/{id}/check-in` et `POST /api/bookings/{id}/no-show` : arrivée constatée ou client non présenté (à partir du jour d'arrivée). Le détail d'une réservation expose `canCheckIn`, `canMarkNoShow`, `canCollect`, `checkedInAt`, `noShowAt`.
- `POST /api/payments/for-booking/{bookingId}/collect-cash` (en-tête `Idempotency-Key`, corps `{ "amount": 950.00, "note": "…" }`) : encaissement du paiement à l'arrivée par l'établissement.
- `GET /api/bookings/supplier?departureFrom=…&departureTo=…` : départs d'une période (Réception).
- Vols : `stops` (0 = direct) et `baggageAllowance` dans `OfferRequest` / `OfferResponse` ; au panier, la quantité d'une ligne de vol est le nombre de passagers (`passengers` des critères), et `passengerNames` y est conservé.
- Vols : `childPrice`, `infantPrice` ; toutes offres : `freeCancellationHours` (null = règle de la plateforme, -1 = non annulable). Critères d'une ligne de vol : `adults`, `children`, `infants`, `passengerDetails` (nom, catégorie, date de naissance, pièce). Réservation : `scheduleChangedAt`, `cancellationHours` ; `POST /api/bookings/{id}/accept-schedule-change` (client).
- Agence : `GET/POST /api/agent/clients`, `GET /api/agent/clients/{id}` ; `POST /api/bookings/for-client` (`{clientId, offerId|bundleId, quantity, travelCriteria, roomTypeId, checkInDate, checkOutDate, rooms, contactPhone, notes}`) ; `GET /api/bookings/admin?offerType=…`. Packs : vols et excursions uniquement ; critères `{participants, offers: {<id>: {...}}}`.
- Recherche des réservations (`GET /api/bookings`, `/api/bookings/admin`, `/api/bookings/supplier`) : `search` porte sur la référence, le nom du client et l'intitulé des prestations réservées.
- Annulation par le client (`POST /api/bookings/{id}/cancel`) : un paiement carte encaissé est remboursé automatiquement et intégralement (notification « Remboursement effectué »). Une annulation par un agent ou l'admin laisse le remboursement à l'admin ; `GET /api/payments/admin?toRefund=true` liste les paiements encaissés de réservations annulées ou expirées.
- Administration des packs : `POST /api/bundles/{id}/moderation` (`{active, reason}`) retire ou remet en vente un pack ; l'agent créateur est notifié et l'action est journalisée (`BUNDLE_MODERATED`). Un pack retiré (`active: false`, `moderationReason`) est refusé au panier, au guichet et à la commande. `DELETE /api/bundles/{id}` par un admin (`BUNDLE_DELETED`) échoue si le pack figure dans un panier ou une réservation.
- Excursions : recherche `startAt` (jour du départ) et `passengers` (places nécessaires) ; `GET/POST /api/offers/{id}/departures` (`{dates,time,places}`), `PUT /api/offers/{id}/departures/{periodId}` (`{totalPlaces}`), `DELETE` (départ sans participant) ; critères d'une ligne : `startDate` (départ), `adults`, `children` ; champs `childPrice`, `meetingPoint`, `includedItems`, `excludedItems`, `guideLanguages`, `difficulty`, `minParticipants` ; résumé de réservation `excursion` ; `GET /api/stats/supplier/excursions` ; tableau de bord : bloc `excursion`.
- Transferts : `GET /api/offers/{id}/taxi-quote?departureAt&returnAt&passengers` (public : véhicules nécessaires, prix par véhicule, total, véhicules libres) ; recherche : `passengers` ; `/api/offers/{id}/fleet` et `/fleet/days` valent aussi pour un transfert (sans prix du jour) ; critères d'une ligne : `taxiTrip` (oneway / round), `taxiDeparture`, `taxiReturn`, `taxiPassengers`, `flightNumber` ; résumé de réservation `transfer` ; tableau de bord fournisseur : bloc `taxi`.
- Location de voiture : `GET /api/offers/{id}/car-quote?pickupAt&returnAt&pickup&dropoff&vehicles` (public : jours facturés, prix, supplément, véhicules libres, motif de refus) ; `GET /api/offers/{id}/fleet?from&to` et `PUT /api/offers/{id}/fleet/days` (`{from,to,action:OPEN|CLOSE,capacity,price}`, loueur propriétaire) ; recherche : `carCategory`, `transmission`, `driverAge` ; `POST /api/bookings/{id}/vehicle-returned` (après `check-in` = remise du véhicule) ; réservation : `returnedAt`, `canReturn`, résumé `rental` ; tableau de bord fournisseur : bloc `car`.
- `GET /api/stats/supplier/flights` : tous les départs à venir d’une compagnie (sièges vendus / restants) ; `GET /api/bookings/supplier?offerId=…` : réservations d’un vol (résumé `flight` : passagers et noms).
- `GET /api/stats/supplier` : pour une compagnie, bloc `flight` (départs, sièges vendus / offerts, taux de remplissage, prochains départs) ; pour un hôtelier, bloc `hotel` (taux d'occupation des 30 prochains jours, nuitées vendues / ouvertes, arrivées des 7 prochains jours).

### 6.4 Obtenir les Taux de Change Indicatifs
```bash
curl -s -X GET "http://localhost:8080/api/currencies/rates"
```
*Réponse attendue (200 OK) :*
```json
{
  "baseCurrency": "MAD",
  "rates": {
    "MAD": 1.0,
    "EUR": 0.092,
    "USD": 0.100,
    "GBP": 0.078
  },
  "updatedAt": "2026-11-01T20:00:00Z",
  "disclaimer": "Toutes les transactions s'effectuent obligatoirement en Dirhams Marocains (MAD). Les devises étrangères sont fournies à titre indicatif."
}
```

### 6.5 Déposer un Message de Contact (Avec Honeypot)
```bash
curl -s -X POST "http://localhost:8080/api/contact" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jean Dupont",
    "email": "jean.dupont@example.com",
    "subject": "Renseignements sur circuit désert",
    "message": "Bonjour, proposez-vous des guides francophones pour le bivouac à Merzouga ?",
    "_hp": ""
  }'
```

