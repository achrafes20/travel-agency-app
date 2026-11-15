-- Taxis et transferts : flotte, passagers et bagages par véhicule, durée du trajet, attente incluse, prix aller-retour.
-- Exécuté par Flyway en V121 (Docker) ; « IF NOT EXISTS » (MariaDB) : sans effet si Hibernate a déjà créé les colonnes en dev.
-- fleet_size est partagée avec les locations de voiture (V20).
ALTER TABLE offers
  ADD COLUMN IF NOT EXISTS fleet_size INT NULL,
  ADD COLUMN IF NOT EXISTS max_passengers INT NULL,
  ADD COLUMN IF NOT EXISTS max_luggage INT NULL,
  ADD COLUMN IF NOT EXISTS round_trip_price DOUBLE NULL,
  ADD COLUMN IF NOT EXISTS trip_minutes INT NULL,
  ADD COLUMN IF NOT EXISTS waiting_minutes INT NULL;

-- Les courses ne décrémentent plus la capacité des périodes (occupation trajet par trajet) :
-- rendre aux périodes de transferts les véhicules encore retirés, puis supprimer ces allocations devenues inutiles.
UPDATE offer_availabilities a
  JOIN offers o ON o.id = a.offer_id AND o.offer_type = 'TAXI_TRANSFER'
  JOIN (SELECT availability_id, SUM(quantity) AS qty FROM booking_allocations WHERE restored = 0 GROUP BY availability_id) s
    ON s.availability_id = a.id
  SET a.capacity = a.capacity + s.qty;
DELETE ba FROM booking_allocations ba
  JOIN offer_availabilities a ON a.id = ba.availability_id
  JOIN offers o ON o.id = a.offer_id AND o.offer_type = 'TAXI_TRANSFER';

UPDATE offers o
  SET o.fleet_size = GREATEST(1, COALESCE((SELECT MAX(a.capacity) FROM offer_availabilities a WHERE a.offer_id = o.id AND a.available_until > NOW()), 1))
  WHERE o.offer_type = 'TAXI_TRANSFER' AND o.fleet_size IS NULL;
UPDATE offers SET max_passengers = 4 WHERE offer_type = 'TAXI_TRANSFER' AND max_passengers IS NULL;
UPDATE offers SET trip_minutes = 60 WHERE offer_type = 'TAXI_TRANSFER' AND trip_minutes IS NULL;
