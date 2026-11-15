-- Remise des packs financée par Atlas Voyage : les lignes des fournisseurs restent au prix plein,
-- la remise est inscrite à part sur la réservation (comme un code promo).
-- Exécuté par Flyway en V123 (Docker) ; « IF NOT EXISTS » (MariaDB) : sans effet si Hibernate a déjà créé la colonne en dev.
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS pack_discount DECIMAL(12,2) NOT NULL DEFAULT 0;
