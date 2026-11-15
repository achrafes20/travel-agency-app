-- Packs : retrait par l'administration (statut, motif, date).
ALTER TABLE bundles ADD COLUMN IF NOT EXISTS active BIT(1) NOT NULL DEFAULT 1;
ALTER TABLE bundles ADD COLUMN IF NOT EXISTS moderation_reason VARCHAR(500) NULL;
ALTER TABLE bundles ADD COLUMN IF NOT EXISTS moderated_at DATETIME(6) NULL;
