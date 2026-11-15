package com.agence.voyage.service;

import com.agence.voyage.entity.Flight;
import com.agence.voyage.exception.BusinessException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.math.BigDecimal;

/**
 * Tarifs d'un vol par catégorie de passager.
 * Adulte (12 ans et +) et enfant (2 à 11 ans) occupent un siège ; un bébé (moins de 2 ans) voyage sur les genoux
 * d'un adulte, sans siège. Prix enfant par défaut = prix adulte ; prix bébé par défaut = gratuit.
 */
public final class FlightFares {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    public static final int MAX_SEATS = 9;

    private FlightFares() {}

    public record Party(int adults, int children, int infants) {
        public int seats() { return adults + children; }
        public int people() { return adults + children + infants; }
    }

    /** Composition du groupe lue dans les critères : adults / children / infants, ou à défaut passengers (adultes). */
    public static Party party(String criteria) {
        try {
            JsonNode n = MAPPER.readTree(criteria == null ? "{}" : criteria);
            int adults = number(n, "adults"), children = number(n, "children"), infants = number(n, "infants");
            if (adults == 0 && children == 0) adults = Math.max(1, firstPositive(n, "passengers", "travelers", "voyageurs"));
            return new Party(adults, children, infants);
        } catch (Exception e) {
            return new Party(1, 0, 0);
        }
    }

    /** Vérifie les règles d'un groupe de passagers. */
    public static Party validate(Party p) {
        if (p.adults() < 1) throw new BusinessException("Un vol se réserve avec au moins un adulte");
        if (p.seats() > MAX_SEATS) throw new BusinessException("Un vol se réserve pour " + MAX_SEATS + " sièges au maximum (adultes et enfants)");
        if (p.infants() > p.adults()) throw new BusinessException("Chaque bébé voyage sur les genoux d'un adulte : un bébé au plus par adulte");
        if (p.children() < 0 || p.infants() < 0) throw new BusinessException("Nombre de passagers invalide");
        return p;
    }

    public static BigDecimal adultPrice(Flight f) { return BookingPricing.money(BigDecimal.valueOf(f.getBasePrice() == null ? 0 : f.getBasePrice())); }
    public static BigDecimal childPrice(Flight f) { return f.getChildPrice() == null ? adultPrice(f) : BookingPricing.money(BigDecimal.valueOf(f.getChildPrice())); }
    public static BigDecimal infantPrice(Flight f) { return f.getInfantPrice() == null ? BigDecimal.ZERO.setScale(2) : BookingPricing.money(BigDecimal.valueOf(f.getInfantPrice())); }

    /** Prix total du groupe. */
    public static BigDecimal total(Flight f, Party p) {
        return BookingPricing.money(adultPrice(f).multiply(BigDecimal.valueOf(p.adults()))
                .add(childPrice(f).multiply(BigDecimal.valueOf(p.children())))
                .add(infantPrice(f).multiply(BigDecimal.valueOf(p.infants()))));
    }

    private static int number(JsonNode n, String key) {
        JsonNode v = n.path(key);
        if (v.isNumber()) return Math.max(0, v.asInt());
        if (v.isTextual() && v.asText().matches("[0-9]+")) return Integer.parseInt(v.asText());
        return 0;
    }

    private static int firstPositive(JsonNode n, String... keys) {
        for (String k : keys) { int v = number(n, k); if (v > 0) return v; }
        return 1;
    }
}
