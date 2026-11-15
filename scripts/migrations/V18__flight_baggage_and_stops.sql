-- Vols (table unique « offers », offer_type = FLIGHT) : bagages inclus et nombre d’escales.
-- Exécuté par Flyway en V118 (Docker) ; « IF NOT EXISTS » (MariaDB) : sans effet si Hibernate a déjà créé les colonnes en dev.
ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS baggage_allowance VARCHAR(160) NULL,
  ADD COLUMN IF NOT EXISTS stops INT NULL DEFAULT 0;
