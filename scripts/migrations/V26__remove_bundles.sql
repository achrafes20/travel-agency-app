-- Suppression du module « packs » (bundles).
-- Les réservations de pack déjà passées sont conservées : leurs prestations deviennent
-- des lignes ordinaires (offre + fournisseur), la ligne « pack » parente est supprimée.
-- Le total payé de la réservation ne change pas (remise pack déjà déduite à l'époque).
-- Idempotent : chaque étape vérifie que l'objet existe encore (sans effet si déjà appliqué).

-- 1. Lignes de réservation : détacher les prestations puis supprimer les lignes « pack ».
SET @has_parent = (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'booking_items' AND COLUMN_NAME = 'parent_item_id');
SET @sql = IF(@has_parent > 0, 'UPDATE booking_items SET parent_item_id = NULL WHERE parent_item_id IS NOT NULL', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

SET @has_bi_bundle = (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'booking_items' AND COLUMN_NAME = 'bundle_id');
SET @sql = IF(@has_bi_bundle > 0,
  'DELETE a FROM booking_allocations a JOIN booking_items i ON i.id = a.booking_item_id WHERE i.bundle_id IS NOT NULL', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;
SET @sql = IF(@has_bi_bundle > 0, 'DELETE FROM booking_items WHERE bundle_id IS NOT NULL', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 2. Paniers : retirer les packs en attente.
SET @has_ci_bundle = (SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'cart_items' AND COLUMN_NAME = 'bundle_id');
SET @sql = IF(@has_ci_bundle > 0, 'DELETE FROM cart_items WHERE bundle_id IS NOT NULL', 'DO 0');
PREPARE s FROM @sql; EXECUTE s; DEALLOCATE PREPARE s;

-- 3. Notifications et journal d'audit liés aux packs.
DELETE FROM notifications WHERE reference_type = 'BUNDLE' OR link LIKE '%page=bundles%';
DELETE FROM audit_logs WHERE action IN ('BUNDLE_MODERATED', 'BUNDLE_DELETED');

-- 4. Contraintes, puis colonnes.
ALTER TABLE booking_items DROP CONSTRAINT IF EXISTS chk_bi_target;
ALTER TABLE booking_items DROP FOREIGN KEY IF EXISTS fk_bi_bundle;
ALTER TABLE booking_items DROP FOREIGN KEY IF EXISTS fk_bi_parent;
ALTER TABLE booking_items DROP INDEX IF EXISTS fk_bi_bundle;
ALTER TABLE booking_items DROP INDEX IF EXISTS fk_bi_parent;
ALTER TABLE booking_items DROP COLUMN IF EXISTS bundle_id;
ALTER TABLE booking_items DROP COLUMN IF EXISTS parent_item_id;

ALTER TABLE cart_items DROP CONSTRAINT IF EXISTS chk_cart_item_target;
ALTER TABLE cart_items DROP FOREIGN KEY IF EXISTS fk_cart_item_bundle;
ALTER TABLE cart_items DROP INDEX IF EXISTS fk_cart_item_bundle;
ALTER TABLE cart_items DROP COLUMN IF EXISTS bundle_id;

ALTER TABLE bookings DROP CONSTRAINT IF EXISTS chk_booking_target;
ALTER TABLE bookings DROP FOREIGN KEY IF EXISTS fk_booking_bundle;
ALTER TABLE bookings DROP INDEX IF EXISTS fk_booking_bundle;
ALTER TABLE bookings DROP COLUMN IF EXISTS bundle_id;
ALTER TABLE bookings DROP COLUMN IF EXISTS pack_discount;

-- 5. Tables des packs.
DROP TABLE IF EXISTS bundle_offers;
DROP TABLE IF EXISTS bundles;
