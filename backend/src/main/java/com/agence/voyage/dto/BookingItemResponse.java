package com.agence.voyage.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Ligne de réservation. Les champs de séjour (chambre, dates, nuits, chambres, voyageurs) ne sont
 * renseignés que pour une ligne d'hôtel ; {@code offerType} vaut le code OfferType (HOTEL, FLIGHT…).
 */
public record BookingItemResponse(Long id, Long parentItemId, Long offerId, Long bundleId, Long supplierId,
 String title, int quantity, BigDecimal unitPrice, BigDecimal lineTotal, String travelCriteria,
 LocalDateTime serviceStartAt, LocalDateTime serviceEndAt,
 String offerType, String roomTypeName, LocalDate checkInDate, LocalDate checkOutDate,
 Integer nights, Integer rooms, Integer adults, Integer children) {

    /** Constructeur historique (sans détail de séjour). */
    public BookingItemResponse(Long id, Long parentItemId, Long offerId, Long bundleId, Long supplierId,
                               String title, int quantity, BigDecimal unitPrice, BigDecimal lineTotal, String travelCriteria,
                               LocalDateTime serviceStartAt, LocalDateTime serviceEndAt) {
        this(id, parentItemId, offerId, bundleId, supplierId, title, quantity, unitPrice, lineTotal, travelCriteria,
                serviceStartAt, serviceEndAt, null, null, null, null, null, null, null, null);
    }
}
