package com.agence.voyage.service;

import com.agence.voyage.entity.Excursion;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ErrorCode;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.math.BigDecimal;

/**
 * Excursions : adultes au prix de base, enfants (2 à 11 ans) au prix enfant (prix adulte s'il n'est pas défini).
 * Chaque participant occupe une place du départ choisi.
 */
public final class ExcursionFares {

    private static final ObjectMapper MAPPER = new ObjectMapper();

    private ExcursionFares() {}

    public record Party(int adults, int children) {
        public int seats() { return adults + children; }
    }

    /** Groupe lu dans les critères : adults / children, sinon le total de participants (tous adultes). */
    public static Party party(String json) {
        try {
            JsonNode n = MAPPER.readTree(json == null ? "{}" : json);
            int children = number(n, 0, "children", "excursionChildren");
            int adults = number(n, -1, "adults", "excursionAdults");
            if (adults < 0) adults = Math.max(1, number(n, 1, "participants", "excursionGuests", "travelers", "voyageurs") - children);
            return new Party(adults, children);
        } catch (Exception e) {
            return new Party(1, 0);
        }
    }

    public static Party validate(Party p) {
        if (p.adults() < 1) throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA, "Un adulte au moins doit participer à l'excursion");
        if (p.children() < 0 || p.seats() > 60) throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA, "Un groupe compte au plus 60 participants");
        return p;
    }

    public static BigDecimal adultPrice(Excursion e) {
        return BigDecimal.valueOf(e.getBasePrice() == null ? 0 : e.getBasePrice());
    }

    public static BigDecimal childPrice(Excursion e) {
        return e.getChildPrice() == null ? adultPrice(e) : BigDecimal.valueOf(e.getChildPrice());
    }

    public static BigDecimal total(Excursion e, Party p) {
        return BookingPricing.money(adultPrice(e).multiply(BigDecimal.valueOf(p.adults())).add(childPrice(e).multiply(BigDecimal.valueOf(p.children()))));
    }

    private static int number(JsonNode n, int fallback, String... keys) {
        for (String k : keys) {
            String v = n.path(k).asText("").trim();
            if (v.matches("[0-9]{1,3}")) return Integer.parseInt(v);
        }
        return fallback;
    }
}
