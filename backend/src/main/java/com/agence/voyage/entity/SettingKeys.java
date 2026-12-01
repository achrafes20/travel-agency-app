package com.agence.voyage.entity;

public final class SettingKeys {
    private SettingKeys() {}

    public static final String BOOKING_CANCELLATION_HOURS = "booking.cancellation.hours";
    public static final String PAYMENT_EXPIRATION_MINUTES = "payment.expiration.minutes";
    public static final String OFFERS_IMAGES_MAX = "offers.images.max";
    public static final String CURRENCY_DEFAULT = "currency.default";
    public static final String PAYMENT_CASH_ENABLED = "payment.cash.enabled";
    public static final String MAINTENANCE_ENABLED = "maintenance.enabled";
    public static final String MAINTENANCE_MESSAGE = "maintenance.message";
    public static final String HOTEL_MAX_STAY_NIGHTS = "hotel.max.stay.nights";
    /** Commission (%) retenue par la plateforme sur chaque réservation ; base du calcul du chiffre d'affaires réel. */
    public static final String COMMISSION_RATE_DEFAULT = "commission.rate.default";
}

