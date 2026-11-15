package com.agence.voyage.dto;
import com.agence.voyage.entity.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
public record BookingSummaryResponse(Long id,String reference,String clientName,String clientEmail,
 BookingStatus status,PaymentStatus paymentStatus,PaymentMethod paymentMethod,BigDecimal total,String currency,
 LocalDateTime createdAt,LocalDateTime serviceStartAt,LocalDateTime serviceEndAt,boolean canCancel,boolean voucherAvailable,boolean canPay,
 java.util.List<String> offerTypes, Stay stay, LocalDateTime checkedInAt, LocalDateTime noShowAt) {
    /** Séjour hôtelier résumé (première ligne d'hôtel visible) : null pour les autres prestations. */
    public record Stay(String roomTypeName, java.time.LocalDate checkInDate, java.time.LocalDate checkOutDate,
                       Integer nights, Integer rooms, Integer adults, Integer children) {}
}

