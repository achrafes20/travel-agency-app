-- Suivi de l'arrivée des clients (espace hôtelier) : arrivée constatée et client non présenté.
-- Dev : créé automatiquement par Hibernate (ddl-auto=update). Prod : appliquer ce script avant le déploiement.
ALTER TABLE bookings
  ADD COLUMN checked_in_at DATETIME(6) NULL,
  ADD COLUMN no_show_at DATETIME(6) NULL;
