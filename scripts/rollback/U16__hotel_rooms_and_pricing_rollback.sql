-- =============================================================================
-- Rollback U16 : Annulation de la migration V16 (Hôtels, Chambres, Inventaire nuit)
-- Idempotent : exécutable plusieurs fois sans erreur.
-- Cible : MySQL 8 (client CLI mysql).
-- =============================================================================

DROP PROCEDURE IF EXISTS downgrade_u16_hotel_rooms;
DELIMITER //
CREATE PROCEDURE downgrade_u16_hotel_rooms()
BEGIN

    -- 1. Suppression des contraintes et colonnes sur cart_items
    IF EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND constraint_name = 'fk_ci_hotel_room_type') THEN
        ALTER TABLE cart_items DROP FOREIGN KEY fk_ci_hotel_room_type;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND column_name = 'hotel_room_type_id') THEN
        ALTER TABLE cart_items DROP COLUMN hotel_room_type_id;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND column_name = 'check_in_date') THEN
        ALTER TABLE cart_items DROP COLUMN check_in_date;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND column_name = 'check_out_date') THEN
        ALTER TABLE cart_items DROP COLUMN check_out_date;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND column_name = 'rooms') THEN
        ALTER TABLE cart_items DROP COLUMN rooms;
    END IF;

    -- 2. Suppression des contraintes, index et colonnes sur booking_items
    IF EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND constraint_name = 'fk_bi_hotel_room_type') THEN
        ALTER TABLE booking_items DROP FOREIGN KEY fk_bi_hotel_room_type;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND index_name = 'idx_bi_stay_dates') THEN
        DROP INDEX idx_bi_stay_dates ON booking_items;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'hotel_room_type_id') THEN
        ALTER TABLE booking_items DROP COLUMN hotel_room_type_id;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'check_in_date') THEN
        ALTER TABLE booking_items DROP COLUMN check_in_date;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'check_out_date') THEN
        ALTER TABLE booking_items DROP COLUMN check_out_date;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'rooms') THEN
        ALTER TABLE booking_items DROP COLUMN rooms;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'nights') THEN
        ALTER TABLE booking_items DROP COLUMN nights;
    END IF;

    -- 3. Suppression des contraintes, index et colonnes sur offer_availabilities
    IF EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND constraint_name = 'fk_avail_room_type') THEN
        ALTER TABLE offer_availabilities DROP FOREIGN KEY fk_avail_room_type;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND index_name = 'idx_avail_room_period') THEN
        DROP INDEX idx_avail_room_period ON offer_availabilities;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND column_name = 'room_type_id') THEN
        ALTER TABLE offer_availabilities DROP COLUMN room_type_id;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND column_name = 'custom_price_per_night') THEN
        ALTER TABLE offer_availabilities DROP COLUMN custom_price_per_night;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND column_name = 'min_stay_nights') THEN
        ALTER TABLE offer_availabilities DROP COLUMN min_stay_nights;
    END IF;

    -- 4. Suppression des tables enfants créées en V16
    DROP TABLE IF EXISTS room_type_images;
    DROP TABLE IF EXISTS room_amenities;
    DROP TABLE IF EXISTS hotel_room_types;
    DROP TABLE IF EXISTS hotel_amenities;

    -- 5. Suppression des colonnes ajoutées sur offers
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'latitude') THEN
        ALTER TABLE offers DROP COLUMN latitude;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'longitude') THEN
        ALTER TABLE offers DROP COLUMN longitude;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'check_in_time') THEN
        ALTER TABLE offers DROP COLUMN check_in_time;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'check_out_time') THEN
        ALTER TABLE offers DROP COLUMN check_out_time;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'cancellation_notes') THEN
        ALTER TABLE offers DROP COLUMN cancellation_notes;
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'children_policy') THEN
        ALTER TABLE offers DROP COLUMN children_policy;
    END IF;

    -- 6. Suppression du paramètre global
    DELETE FROM settings WHERE setting_key = 'hotel.max.stay.nights';

END //
DELIMITER ;

CALL downgrade_u16_hotel_rooms();
DROP PROCEDURE IF EXISTS downgrade_u16_hotel_rooms;

