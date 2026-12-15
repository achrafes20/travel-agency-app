# Atlas Voyage 🇲🇦 — Plateforme de Voyage & Tourisme

[![Java 21](https://img.shields.io/badge/Java-21_LTS-orange.svg?logo=openjdk)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.3.4-brightgreen.svg?logo=springboot)](https://spring.io/projects/spring-boot)
[![Frontend](https://img.shields.io/badge/Frontend-Vanilla_JS-yellow.svg?logo=javascript)](https://developer.mozilla.org/)
[![Docker](https://img.shields.io/badge/Run-Docker_Compose-2496ED.svg?logo=docker)](docker-compose.yml)

Atlas Voyage est une plateforme marocaine de réservation de voyage et d'e-tourisme : **hôtels & riads, vols, location de voitures, taxis & transferts aéroportuaires et excursions guidées**. Elle propose un catalogue public et quatre espaces métiers — **Client, Fournisseur, Agent et Administrateur** — couvrant la réservation en ligne, le paiement (carte sandbox ou espèces en agence), les bons de séjour PDF, le support client et la supervision de l'agence.

L'architecture est découplée : une **API REST Spring Boot 3.3.4 (Java 21)** et un **frontend en JavaScript Vanilla** (sans étape de build obligatoire), sur une base **MariaDB/MySQL**, avec une sécurité conforme OWASP (JWT en cookies HttpOnly, rotation des refresh tokens, CSRF, limitation de débit).

> 📖 **Documentation complète** (fonctionnalités, stack détaillée, configuration, dépannage, arborescence) : **[docs/guide_complet.md](docs/guide_complet.md)** · Index de toute la documentation : **[docs/README.md](docs/README.md)**.

---

## 🚀 Lancer la pile avec Docker

**Seul [Docker Desktop](https://www.docker.com/products/docker-desktop/) est requis** — ni JDK, ni MySQL/XAMPP, ni Node.

```bash
git clone https://github.com/achrafes20/travel-agency-app.git
cd travel-agency-app
docker compose up -d --build
```

Le premier démarrage prend ~1 à 2 min (compilation du backend). Ensuite, MariaDB est migrée par Flyway puis **les données de démonstration sont créées automatiquement** (profil `dev`) : comptes, villes, **18 offres** des cinq catégories avec disponibilités, et un an d'historique de réservations pour les statistiques.

Suivre le démarrage (attendre la ligne de disponibilité, ~30 s après le build) :

```bash
docker compose logs -f backend
```

### Services et URLs

| Service | URL |
| --- | --- |
| **Application (accueil public)** | <http://localhost:5500/frontend/accueil.html> |
| Page de connexion | <http://localhost:5500/frontend/connexion.html> |
| API — contrôle de santé | <http://localhost:8080/api/status> |
| API — documentation Swagger | <http://localhost:8080/swagger-ui.html> |
| Mailpit (e-mails envoyés en démo) | <http://localhost:8025> |
| phpMyAdmin (base de données) | <http://localhost:8081> |
| MariaDB | `localhost:3307` · `root` / `root` |

---

## 🔑 Comptes de démonstration

Tous les comptes utilisent le mot de passe **`password123`**.

| Espace | E-mail | Détail |
| --- | --- | --- |
| Administrateur | `omar.tazi@atlasvoyage.ma` | Omar Tazi |
| Agent | `nadia.elfassi@atlasvoyage.ma` | Nadia El Fassi |
| Fournisseur | `karim.idrissi@atlasvoyage.ma` | Hôtels & riads |
| Fournisseur | `vols@atlasvoyage.ma` | Vols |
| Fournisseur | `voitures@atlasvoyage.ma` | Location de voiture |
| Fournisseur | `transferts@atlasvoyage.ma` | Taxis & transferts |
| Fournisseur | `excursions@atlasvoyage.ma` | Excursions |
| Client | `sarah.benali@example.com` | Historique complet |

> Liste complète des comptes (6 clients, 5 fournisseurs, 2 agents) : voir **[docs/guide_complet.md](docs/guide_complet.md#7-comptes-de-démonstration-développement-local)**.

Paiement par carte en sandbox : **`4242 4242 4242 4242`**, date d'expiration future et CVC au choix.

---

## 📂 Documentation & contribution

- **Guide complet** : [docs/guide_complet.md](docs/guide_complet.md)
- **Index documentaire** : [docs/README.md](docs/README.md)
- **Répertoire des endpoints API** : [docs/api_endpoints.md](docs/api_endpoints.md)
- **Manuels par rôle** : [docs/manuel/README.md](docs/manuel/README.md)
- **Sécurité** : [SECURITY.md](SECURITY.md) · **Contribution** : [CONTRIBUTING.md](CONTRIBUTING.md) · **Journal des modifications** : [CHANGELOG.md](CHANGELOG.md)
