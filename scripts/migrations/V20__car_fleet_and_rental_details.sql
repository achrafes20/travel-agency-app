-- Location de voiture : flotte, caractéristiques et conditions du véhicule ; restitution du véhicule.
-- Exécuté par Flyway en V120 (Docker) ; « IF NOT EXISTS » (MariaDB) : sans effet si Hibernate a déjà créé les colonnes en dev.
ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS fleet_size INT NULL,
  ADD COLUMN IF NOT EXISTS category VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS fuel_type VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS air_conditioning BIT NULL,
  ADD COLUMN IF NOT EXISTS doors INT NULL,
  ADD COLUMN IF NOT EXISTS luggage INT NULL,
  ADD COLUMN IF NOT EXISTS mileage_limit_km INT NULL,
  ADD COLUMN IF NOT EXISTS deposit_amount DOUBLE NULL,
  ADD COLUMN IF NOT EXISTS insurance VARCHAR(500) NULL,
  ADD COLUMN IF NOT EXISTS minimum_rental_days INT NULL,
  ADD COLUMN IF NOT EXISTS one_way_fee DOUBLE NULL;
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS returned_at DATETIME(6) NULL;

-- Les locations ne décrémentent plus la capacité des périodes (occupation jour par jour) :
-- rendre aux périodes de voitures les véhicules encore retirés, puis supprimer ces allocations devenues inutiles.
UPDATE offer_availabilities a
  JOIN offers o ON o.id = a.offer_id AND o.offer_type = 'CAR'
  JOIN (SELECT availability_id, SUM(quantity) AS qty FROM booking_allocations WHERE restored = 0 GROUP BY availability_id) s
    ON s.availability_id = a.id
  SET a.capacity = a.capacity + s.qty;
DELETE ba FROM booking_allocations ba
  JOIN offer_availabilities a ON a.id = ba.availability_id
  JOIN offers o ON o.id = a.offer_id AND o.offer_type = 'CAR';

-- Flotte = plus grande capacité des périodes à venir ; valeurs par défaut des nouvelles conditions.
UPDATE offers o
  SET o.fleet_size = GREATEST(1, COALESCE((SELECT MAX(a.capacity) FROM offer_availabilities a WHERE a.offer_id = o.id AND a.available_until > NOW()), 1))
  WHERE o.offer_type = 'CAR' AND o.fleet_size IS NULL;
UPDATE offers SET minimum_rental_days = 1 WHERE offer_type = 'CAR' AND minimum_rental_days IS NULL;
UPDATE offers SET air_conditioning = 1 WHERE offer_type = 'CAR' AND air_conditioning IS NULL;
