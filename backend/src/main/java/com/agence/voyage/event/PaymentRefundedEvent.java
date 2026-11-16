package com.agence.voyage.event;
import java.math.BigDecimal;
/** Remboursement effectué (total ou partiel) : le client est prévenu. */
public record PaymentRefundedEvent(String eventId,Long paymentId,Long bookingId,Long clientId,String reference,BigDecimal amount,boolean full) {}
