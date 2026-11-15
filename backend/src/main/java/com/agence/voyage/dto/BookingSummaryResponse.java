package com.agence.voyage.dto;
import com.agence.voyage.entity.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
public record BookingSummaryResponse(Long id,String reference,String clientName,String clientEmail,
 BookingStatus status,PaymentStatus paymentStatus,PaymentMethod paymentMethod,BigDecimal total,String currency,
 LocalDateTime createdAt,LocalDateTime serviceStartAt,LocalDateTime serviceEndAt,boolean canCancel,boolean voucherAvailable,boolean canPay,
 java.util.List<String> offerTypes, Stay stay, LocalDateTime checkedInAt, LocalDateTime noShowAt, Trip flight, Rental rental, Transfer transfer, Outing excursion) {
    /** Excursion résumée : départ choisi, adultes et enfants. */
    public record Outing(Long offerId, String title, LocalDateTime departureAt, int adults, int children) {}
    /** Transfert résumé : trajet, prise en charge, retour éventuel, passagers, véhicules et numéro de vol. */
    public record Transfer(Long offerId, String title, String from, String to, LocalDateTime pickupAt, LocalDateTime returnAt,
                           int passengers, int vehicles, String flightNumber, boolean roundTrip, LocalDateTime returnedAt) {}
    /** Location de voiture résumée (première ligne de location visible) : null pour les autres prestations. */
    public record Rental(Long offerId, String title, LocalDateTime pickupAt, LocalDateTime returnAt, String pickup, String dropoff,
                         String driverName, Integer driverAge, int days, int vehicles, LocalDateTime returnedAt) {}
    /** Vol résumé (première ligne de vol visible) : null pour les autres prestations. */
    public record Trip(Long offerId, String title, LocalDateTime departureAt, LocalDateTime arrivalAt, Integer passengers, java.util.List<String> passengerNames) {}
    /** Séjour hôtelier résumé (première ligne d'hôtel visible) : null pour les autres prestations. */
    public record Stay(String roomTypeName, java.time.LocalDate checkInDate, java.time.LocalDate checkOutDate,
                       Integer nights, Integer rooms, Integer adults, Integer children) {}
}

