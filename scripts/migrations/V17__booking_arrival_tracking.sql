-- Suivi de l'arrivée des clients (espace hôtelier) : arrivée constatée et client non présenté.
-- Exécuté par Flyway en V117 (Docker) ; « IF NOT EXISTS » (MariaDB) : sans effet si Hibernate a déjà créé les colonnes en dev.
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS checked_in_at DATETIME(6) NULL,
  ADD COLUMN IF NOT EXISTS no_show_at DATETIME(6) NULL;
