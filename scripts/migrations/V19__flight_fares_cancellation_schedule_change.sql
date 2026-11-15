-- Vols : prix enfant / bébé ; toutes offres : délai d'annulation gratuite propre ; réservations : changement d'horaire.
-- Exécuté par Flyway en V119 (Docker) ; « IF NOT EXISTS » (MariaDB) : sans effet si Hibernate a déjà créé les colonnes en dev.
ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS free_cancellation_hours INT NULL,
  ADD COLUMN IF NOT EXISTS child_price DOUBLE NULL,
  ADD COLUMN IF NOT EXISTS infant_price DOUBLE NULL;
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS schedule_changed_at DATETIME(6) NULL;
