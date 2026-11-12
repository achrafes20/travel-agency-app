-- =============================================================================
-- Migration V16 : Restructuration Hôtels (Établissement parent / Types de chambres),
-- inventaire par nuit (chevauchement), tarification des séjours et backfill sécurisé.
-- Idempotent : exécutable plusieurs fois sans erreur, même après ajout de nouveaux types.
-- SGBD cible : MySQL 8 / MariaDB (client CLI mysql).
-- =============================================================================

DROP PROCEDURE IF EXISTS upgrade_v16_hotel_rooms;
DELIMITER //
CREATE PROCEDURE upgrade_v16_hotel_rooms()
BEGIN

    -- 1. Paramètre global : Durée maximale d'un séjour hôtel (30 nuits par défaut)
    IF NOT EXISTS (SELECT 1 FROM settings WHERE setting_key = 'hotel.max.stay.nights') THEN
        INSERT INTO settings (setting_key, setting_value, value_type, description, min_value, max_value, updated_at, updated_by)
        VALUES ('hotel.max.stay.nights', '30', 'INTEGER', 'Durée maximale en nuits pour une réservation d''hôtel', 1.0, 90.0, NOW(), 'system');
    END IF;

    -- 2. Enrichissement de la table offers pour les établissements (check-in/out NULL par défaut)
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'latitude') THEN
        ALTER TABLE offers ADD COLUMN latitude DECIMAL(10,8) NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'longitude') THEN
        ALTER TABLE offers ADD COLUMN longitude DECIMAL(11,8) NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'check_in_time') THEN
        ALTER TABLE offers ADD COLUMN check_in_time TIME NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'check_out_time') THEN
        ALTER TABLE offers ADD COLUMN check_out_time TIME NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'cancellation_notes') THEN
        ALTER TABLE offers ADD COLUMN cancellation_notes VARCHAR(1000) NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offers' AND column_name = 'children_policy') THEN
        ALTER TABLE offers ADD COLUMN children_policy VARCHAR(1000) NULL;
    END IF;

    -- 3. Table des équipements de l'établissement hôtel / riad
    CREATE TABLE IF NOT EXISTS hotel_amenities (
        hotel_id BIGINT NOT NULL,
        amenity VARCHAR(50) NOT NULL,
        CONSTRAINT pk_hotel_amenities PRIMARY KEY (hotel_id, amenity),
        CONSTRAINT fk_amenity_hotel FOREIGN KEY (hotel_id) REFERENCES offers(id) ON DELETE CASCADE
    );

    -- 4. Table des types de chambre (enfants de l'établissement)
    CREATE TABLE IF NOT EXISTS hotel_room_types (
        id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
        hotel_id BIGINT NOT NULL,
        name VARCHAR(255) NOT NULL,
        description VARCHAR(2000) NULL,
        max_adults INT NOT NULL DEFAULT 2,
        max_children INT NOT NULL DEFAULT 0,
        total_rooms INT NOT NULL DEFAULT 1,
        price_per_night DECIMAL(12,2) NOT NULL,
        meal_plan VARCHAR(30) NOT NULL DEFAULT 'ROOM_ONLY',
        room_size_sqm INT NULL,
        bed_type VARCHAR(100) NULL,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        CONSTRAINT fk_room_type_hotel FOREIGN KEY (hotel_id) REFERENCES offers(id) ON DELETE CASCADE,
        CONSTRAINT chk_room_adults CHECK (max_adults >= 1),
        CONSTRAINT chk_room_children CHECK (max_children >= 0),
        CONSTRAINT chk_room_total CHECK (total_rooms >= 1),
        CONSTRAINT chk_room_price CHECK (price_per_night >= 0),
        INDEX idx_room_type_hotel_active (hotel_id, active)
    );

    -- 5. Table des équipements spécifiques à chaque chambre
    CREATE TABLE IF NOT EXISTS room_amenities (
        room_type_id BIGINT NOT NULL,
        amenity VARCHAR(50) NOT NULL,
        CONSTRAINT pk_room_amenities PRIMARY KEY (room_type_id, amenity),
        CONSTRAINT fk_amenity_room_type FOREIGN KEY (room_type_id) REFERENCES hotel_room_types(id) ON DELETE CASCADE
    );

    -- 6. Table des photos spécifiques à chaque type de chambre
    CREATE TABLE IF NOT EXISTS room_type_images (
        room_type_id BIGINT NOT NULL,
        image_path VARCHAR(255) NOT NULL,
        CONSTRAINT fk_image_room_type FOREIGN KEY (room_type_id) REFERENCES hotel_room_types(id) ON DELETE CASCADE
    );

    -- 7. Rattachement de offer_availabilities aux types de chambre
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND column_name = 'room_type_id') THEN
        ALTER TABLE offer_availabilities ADD COLUMN room_type_id BIGINT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND column_name = 'custom_price_per_night') THEN
        ALTER TABLE offer_availabilities ADD COLUMN custom_price_per_night DECIMAL(12,2) NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND column_name = 'min_stay_nights') THEN
        ALTER TABLE offer_availabilities ADD COLUMN min_stay_nights INT NOT NULL DEFAULT 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND constraint_name = 'fk_avail_room_type') THEN
        ALTER TABLE offer_availabilities ADD CONSTRAINT fk_avail_room_type FOREIGN KEY (room_type_id) REFERENCES hotel_room_types(id) ON DELETE RESTRICT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE table_schema = DATABASE() AND table_name = 'offer_availabilities' AND index_name = 'idx_avail_room_period') THEN
        CREATE INDEX idx_avail_room_period ON offer_availabilities (room_type_id, available_from, available_until);
    END IF;

    -- 8. Colonnes requêtables sur booking_items pour le calcul d'inventaire par nuit
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'hotel_room_type_id') THEN
        ALTER TABLE booking_items ADD COLUMN hotel_room_type_id BIGINT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'check_in_date') THEN
        ALTER TABLE booking_items ADD COLUMN check_in_date DATE NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'check_out_date') THEN
        ALTER TABLE booking_items ADD COLUMN check_out_date DATE NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'rooms') THEN
        ALTER TABLE booking_items ADD COLUMN rooms INT NOT NULL DEFAULT 1;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND column_name = 'nights') THEN
        ALTER TABLE booking_items ADD COLUMN nights INT NOT NULL DEFAULT 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND constraint_name = 'fk_bi_hotel_room_type') THEN
        ALTER TABLE booking_items ADD CONSTRAINT fk_bi_hotel_room_type FOREIGN KEY (hotel_room_type_id) REFERENCES hotel_room_types(id) ON DELETE RESTRICT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.STATISTICS WHERE table_schema = DATABASE() AND table_name = 'booking_items' AND index_name = 'idx_bi_stay_dates') THEN
        CREATE INDEX idx_bi_stay_dates ON booking_items (hotel_room_type_id, check_in_date, check_out_date);
    END IF;

    -- 9. Colonnes sur cart_items pour persister la sélection dans le panier
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND column_name = 'hotel_room_type_id') THEN
        ALTER TABLE cart_items ADD COLUMN hotel_room_type_id BIGINT NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND column_name = 'check_in_date') THEN
        ALTER TABLE cart_items ADD COLUMN check_in_date DATE NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND column_name = 'check_out_date') THEN
        ALTER TABLE cart_items ADD COLUMN check_out_date DATE NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.COLUMNS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND column_name = 'rooms') THEN
        ALTER TABLE cart_items ADD COLUMN rooms INT NOT NULL DEFAULT 1;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE table_schema = DATABASE() AND table_name = 'cart_items' AND constraint_name = 'fk_ci_hotel_room_type') THEN
        ALTER TABLE cart_items ADD CONSTRAINT fk_ci_hotel_room_type FOREIGN KEY (hotel_room_type_id) REFERENCES hotel_room_types(id) ON DELETE RESTRICT;
    END IF;

    -- -------------------------------------------------------------
    -- 10. CONVERSION DES ANCIENNES PÉRIODES DE 2 HEURES DES HÔTELS
    -- -------------------------------------------------------------
    -- Si une disponibilité d'hôtel historique couvre <= 4 heures (ex: démo stats 08:00-10:00),
    -- on convertit available_until au lendemain 12:00:00 pour couvrir au moins 1 nuitée hôtelière complète.
    UPDATE offer_availabilities oa
    JOIN offers o ON oa.offer_id = o.id
    SET oa.available_from = TIMESTAMP(DATE(oa.available_from), '14:00:00'),
        oa.available_until = TIMESTAMP(DATE_ADD(DATE(oa.available_from), INTERVAL 1 DAY), '12:00:00')
    WHERE o.offer_type = 'HOTEL'
      AND oa.room_type_id IS NULL
      AND TIMESTAMPDIFF(HOUR, oa.available_from, oa.available_until) <= 4;

    -- -------------------------------------------------------------
    -- 11. BACKFILL IDEMPOTENT ET STRICT
    -- -------------------------------------------------------------

    -- A. Création du 1er type de chambre pour les hôtels n'ayant encore AUCUN type de chambre
    -- total_rooms est extrait de MAX(capacity) de l'hôtel, ou 1 à défaut (documenté).
    INSERT INTO hotel_room_types (hotel_id, name, description, max_adults, max_children, total_rooms, price_per_night, meal_plan, active)
    SELECT 
        o.id,
        COALESCE(NULLIF(TRIM(o.room_type), ''), 'Chambre Standard'),
        CONCAT('Hébergement standard - ', o.title),
        2,
        0,
        COALESCE((SELECT MAX(oa.capacity) FROM offer_availabilities oa WHERE oa.offer_id = o.id), 1),
        CAST(COALESCE(o.base_price, 0.00) AS DECIMAL(12,2)),
        'ROOM_ONLY',
        TRUE
    FROM offers o
    WHERE o.offer_type = 'HOTEL'
      AND NOT EXISTS (SELECT 1 FROM hotel_room_types hrt WHERE hrt.hotel_id = o.id);

    -- B. Rattachement des disponibilités d'hôtels existantes :
    -- Rattache uniquement au 1er type (MIN(id)) pour les hôtels n'ayant qu'un seul type
    UPDATE offer_availabilities oa
    JOIN offers o ON oa.offer_id = o.id
    JOIN (
        SELECT hotel_id, MIN(id) AS first_room_type_id
        FROM hotel_room_types
        GROUP BY hotel_id
        HAVING COUNT(*) = 1
    ) hrt_single ON hrt_single.hotel_id = o.id
    SET oa.room_type_id = hrt_single.first_room_type_id
    WHERE o.offer_type = 'HOTEL' 
      AND oa.room_type_id IS NULL;

    -- C1. Extraction initiale de check_in_date et assignation de la chambre
    -- Utilise STR_TO_DATE(LEFT(valeur, 10), '%Y-%m-%d') pour tolérer les timestamps ISO
    UPDATE booking_items bi
    JOIN offers o ON bi.offer_id = o.id
    JOIN (
        SELECT hotel_id, MIN(id) AS first_room_type_id
        FROM hotel_room_types
        GROUP BY hotel_id
        HAVING COUNT(*) = 1
    ) hrt_single ON hrt_single.hotel_id = o.id
    SET 
        bi.hotel_room_type_id = hrt_single.first_room_type_id,
        bi.check_in_date = COALESCE(
            CASE WHEN bi.travel_criteria IS NOT NULL AND bi.travel_criteria != '' AND JSON_VALID(bi.travel_criteria) = 1 THEN
                COALESCE(
                    STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.hotelArrival')), 'null'), 10), '%Y-%m-%d'),
                    STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.startDate')), 'null'), 10), '%Y-%m-%d'),
                    STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.start')), 'null'), 10), '%Y-%m-%d')
                )
            ELSE NULL END,
            CAST(bi.service_start_at AS DATE)
        ),
        bi.rooms = COALESCE(
            CASE WHEN bi.travel_criteria IS NOT NULL AND bi.travel_criteria != '' AND JSON_VALID(bi.travel_criteria) = 1 
                      AND JSON_EXTRACT(bi.travel_criteria, '$.rooms') IS NOT NULL
                      AND JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.rooms')) REGEXP '^[0-9]+$'
                 THEN CAST(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.rooms')) AS UNSIGNED)
                 ELSE NULL END,
            bi.quantity,
            1
        )
    WHERE o.offer_type = 'HOTEL'
      AND bi.hotel_room_type_id IS NULL;

    -- C2. Calcul de check_out_date strictement supérieur à check_in_date
    UPDATE booking_items bi
    JOIN offers o ON bi.offer_id = o.id
    SET 
        bi.check_out_date = CASE 
            WHEN (
                CASE WHEN bi.travel_criteria IS NOT NULL AND bi.travel_criteria != '' AND JSON_VALID(bi.travel_criteria) = 1 THEN
                    COALESCE(
                        STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.hotelDeparture')), 'null'), 10), '%Y-%m-%d'),
                        STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.endDate')), 'null'), 10), '%Y-%m-%d'),
                        STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.end')), 'null'), 10), '%Y-%m-%d')
                    )
                ELSE NULL END
            ) > bi.check_in_date THEN (
                CASE WHEN bi.travel_criteria IS NOT NULL AND bi.travel_criteria != '' AND JSON_VALID(bi.travel_criteria) = 1 THEN
                    COALESCE(
                        STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.hotelDeparture')), 'null'), 10), '%Y-%m-%d'),
                        STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.endDate')), 'null'), 10), '%Y-%m-%d'),
                        STR_TO_DATE(LEFT(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(bi.travel_criteria, '$.end')), 'null'), 10), '%Y-%m-%d')
                    )
                ELSE NULL END
            )
            WHEN CAST(bi.service_end_at AS DATE) > bi.check_in_date THEN CAST(bi.service_end_at AS DATE)
            ELSE DATE_ADD(bi.check_in_date, INTERVAL 1 DAY)
        END
    WHERE o.offer_type = 'HOTEL'
      AND (bi.check_out_date IS NULL OR bi.check_out_date <= bi.check_in_date);

    -- C3. Finalisation des nuits (>= 1) et synchronisation des heures de service
    UPDATE booking_items bi
    JOIN offers o ON bi.offer_id = o.id
    SET 
        bi.nights = GREATEST(1, DATEDIFF(bi.check_out_date, bi.check_in_date)),
        bi.service_start_at = TIMESTAMP(bi.check_in_date, '14:00:00'),
        bi.service_end_at = TIMESTAMP(bi.check_out_date, '12:00:00')
    WHERE o.offer_type = 'HOTEL'
      AND bi.hotel_room_type_id IS NOT NULL;

    -- D. Rattachement des cart_items existants :
    UPDATE cart_items ci
    JOIN offers o ON ci.offer_id = o.id
    JOIN (
        SELECT hotel_id, MIN(id) AS first_room_type_id
        FROM hotel_room_types
        GROUP BY hotel_id
        HAVING COUNT(*) = 1
    ) hrt_single ON hrt_single.hotel_id = o.id
    SET ci.hotel_room_type_id = hrt_single.first_room_type_id,
        ci.rooms = COALESCE(ci.quantity, 1)
    WHERE o.offer_type = 'HOTEL'
      AND ci.hotel_room_type_id IS NULL;

END //
DELIMITER ;

CALL upgrade_v16_hotel_rooms();
DROP PROCEDURE IF EXISTS upgrade_v16_hotel_rooms;
