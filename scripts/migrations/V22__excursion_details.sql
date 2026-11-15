-- Excursions : informations pratiques (rendez-vous, inclus / non inclus, langues du guide, difficulté, minimum de participants).
-- Le prix enfant réutilise offers.child_price (V19, partagé avec les vols).
-- Exécuté par Flyway en V122 (Docker) ; « IF NOT EXISTS » (MariaDB) : sans effet si Hibernate a déjà créé les colonnes en dev.
ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS meeting_point VARCHAR(300) NULL,
  ADD COLUMN IF NOT EXISTS included_items VARCHAR(1000) NULL,
  ADD COLUMN IF NOT EXISTS excluded_items VARCHAR(1000) NULL,
  ADD COLUMN IF NOT EXISTS guide_languages VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS difficulty VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS min_participants INT NULL;
