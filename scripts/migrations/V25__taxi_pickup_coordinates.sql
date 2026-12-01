-- Taxis et transferts : coordonnées GPS des points de prise en charge et de dépose.
-- Permet au client de voir la prise en charge sur la carte et au voucher/fiche d'imprimer un lien geo:.
-- Exécuté par Flyway (prod) ; « IF NOT EXISTS » : sans effet si Hibernate a déjà créé les colonnes en dev.
ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS pickup_latitude  DOUBLE NULL,
  ADD COLUMN IF NOT EXISTS pickup_longitude DOUBLE NULL,
  ADD COLUMN IF NOT EXISTS dropoff_latitude DOUBLE NULL,
  ADD COLUMN IF NOT EXISTS dropoff_longitude DOUBLE NULL;
