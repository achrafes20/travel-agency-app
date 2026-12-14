-- Suite de V26 (suppression des packs) : l'ancienne remise pack (bookings.pack_discount, supprimée)
-- est reportée dans la remise de la réservation pour que « sous-total − remise = total » reste vrai
-- sur les réservations de pack déjà passées (récapitulatif, voucher PDF, statistiques).
-- Seules les réservations dont l'écart n'est expliqué par aucune remise sont concernées.
-- Idempotent : une fois corrigée, une réservation ne vérifie plus la condition.
UPDATE bookings
SET discount = ROUND(subtotal - total, 2)
WHERE subtotal IS NOT NULL
  AND total IS NOT NULL
  AND ROUND(subtotal - COALESCE(discount, 0), 2) > ROUND(total, 2);
