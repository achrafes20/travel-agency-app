package com.agence.voyage.entity;

public enum MealPlan {
    ROOM_ONLY,
    BREAKFAST_INCLUDED,
    HALF_BOARD,
    FULL_BOARD,
    ALL_INCLUSIVE;

    /** Accepte aussi l'ancien code « BREAKFAST » envoyé par d'anciennes versions du formulaire fournisseur. */
    @com.fasterxml.jackson.annotation.JsonCreator
    public static MealPlan fromJson(String value) {
        if (value == null || value.isBlank()) return null;
        String code = value.trim().toUpperCase(java.util.Locale.ROOT);
        if ("BREAKFAST".equals(code)) return BREAKFAST_INCLUDED;
        try {
            return valueOf(code);
        } catch (IllegalArgumentException e) {
            throw new com.agence.voyage.exception.BusinessException("Formule de repas inconnue : " + value
                    + " (valeurs : ROOM_ONLY, BREAKFAST_INCLUDED, HALF_BOARD, FULL_BOARD, ALL_INCLUSIVE)");
        }
    }
}

