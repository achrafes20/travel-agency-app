package com.agence.voyage.dto;

import com.agence.voyage.entity.Bundle;
import com.agence.voyage.entity.Offer;
import com.agence.voyage.entity.OfferType;
import com.agence.voyage.service.OfferService;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;

public class BundleResponse {

    private Long id;
    private String title;
    private String description;
    private Double discountPercentage;
    private Long createdById;
    private String createdByName;
    private boolean active = true;
    private String moderationReason;
    private java.time.LocalDateTime moderatedAt;
    public boolean isActive() { return active; }
    public String getModerationReason() { return moderationReason; }
    public java.time.LocalDateTime getModeratedAt() { return moderatedAt; }
    private List<OfferSummary> offers;
    private List<String> cities;
    private Double sumPrice;
    private Double finalPrice;
    private Double childFinalPrice;
    public Double getChildFinalPrice() { return childFinalPrice; }
    private Integer stock;
    private String limitingOfferTitle;
    /** true si le pack peut être acheté maintenant : actif + toutes les prestations actives + au moins une place restante. */
    private boolean buyable = true;
    /** Si non réservable, texte court expliquant pourquoi (prestation désactivée, plus de départ, pack retiré). */
    private String unavailableReason;
    public boolean isBuyable() { return buyable; }
    public String getUnavailableReason() { return unavailableReason; }

    public static class OfferSummary {
        private Long id;
        private OfferType type;
        private String title;
        private String cityName;
        private Double basePrice;
        private Integer stock;
        private Boolean active;
        private String image;
        /** Vol : horaires et classe ; excursion : durée et départs à venir avec places restantes. */
        private java.time.LocalDateTime departureDateTime;
        private java.time.LocalDateTime arrivalDateTime;
        private java.time.LocalDateTime returnDepartureDateTime;
        private Boolean roundTrip;
        private String cabinClass;
        private String route;
        private Integer durationHours;
        private List<Departure> departures;
        public record Departure(java.time.LocalDateTime startAt, int remaining) {}
        public java.time.LocalDateTime getDepartureDateTime() { return departureDateTime; }
        public java.time.LocalDateTime getArrivalDateTime() { return arrivalDateTime; }
        public java.time.LocalDateTime getReturnDepartureDateTime() { return returnDepartureDateTime; }
        public Boolean getRoundTrip() { return roundTrip; }
        public String getCabinClass() { return cabinClass; }
        public String getRoute() { return route; }
        public Integer getDurationHours() { return durationHours; }
        public List<Departure> getDepartures() { return departures; }

        static OfferSummary from(Offer offer) {
            OfferSummary s = new OfferSummary();
            s.id = offer.getId();
            s.type = OfferService.typeOf(offer);
            s.title = offer.getTitle();
            s.cityName = offer.getCity() != null ? offer.getCity().getName() : null;
            s.basePrice = offer.getBasePrice();
            s.stock = offer.getStock();
            s.active = offer.getActive();
            s.image = offer.getImages().isEmpty() ? null : offer.getImages().get(0);
            Object real = org.hibernate.Hibernate.unproxy(offer);
            if (real instanceof com.agence.voyage.entity.Flight f) {
                s.departureDateTime = f.getDepartureDateTime(); s.arrivalDateTime = f.getArrivalDateTime();
                s.returnDepartureDateTime = f.getReturnDepartureDateTime(); s.roundTrip = Boolean.TRUE.equals(f.getRoundTrip());
                s.cabinClass = f.getCabinClass(); s.route = f.getDepartureAirport() + " → " + f.getArrivalAirport();
                if (!f.getAvailabilities().isEmpty()) s.stock = f.getAvailabilities().stream().filter(a -> f.getDepartureDateTime() != null && !a.getStartAt().isAfter(f.getDepartureDateTime()) && !a.getEndAt().isBefore(f.getDepartureDateTime()))
                        .mapToInt(a -> a.getCapacity() == null ? 0 : a.getCapacity()).findFirst().orElse(0);
            } else if (real instanceof com.agence.voyage.entity.Excursion e) {
                java.time.LocalDateTime now = java.time.LocalDateTime.now(com.agence.voyage.service.BookingPricing.CASABLANCA_ZONE);
                s.durationHours = e.getDurationHours();
                s.departures = e.getAvailabilities().stream().filter(a -> a.getStartAt().isAfter(now) && a.getCapacity() != null && a.getCapacity() > 0)
                        .sorted(Comparator.comparing(com.agence.voyage.entity.OfferAvailability::getStartAt))
                        .map(a -> new Departure(a.getStartAt(), a.getCapacity())).toList();
                if (!e.getAvailabilities().isEmpty()) s.stock = s.departures.stream().mapToInt(Departure::remaining).max().orElse(0);
            }
            return s;
        }

        public Long getId() {
            return id;
        }

        public OfferType getType() {
            return type;
        }

        public String getTitle() {
            return title;
        }

        public String getCityName() {
            return cityName;
        }

        public Double getBasePrice() {
            return basePrice;
        }

        public Integer getStock() {
            return stock;
        }

        public Boolean getActive() {
            return active;
        }

        public String getImage() {
            return image;
        }
    }

    public static BundleResponse from(Bundle bundle) {
        BundleResponse r = new BundleResponse();
        r.id = bundle.getId();
        r.title = bundle.getTitle();
        r.description = bundle.getDescription();
        r.discountPercentage = bundle.getDiscountPercentage();
        r.active = bundle.isActive();
        r.moderationReason = bundle.getModerationReason();
        r.moderatedAt = bundle.getModeratedAt();
        if (bundle.getCreatedBy() != null) {
            r.createdById = bundle.getCreatedBy().getId();
            r.createdByName = bundle.getCreatedBy().getFullName();
        }
        r.offers = bundle.getOffers().stream().map(OfferSummary::from).toList();
        r.cities = bundle.getOffers().stream()
                .map(o -> o.getCity() != null ? o.getCity().getName() : null)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        r.sumPrice = round(bundle.getOffers().stream()
                .mapToDouble(o -> o.getBasePrice() == null ? 0 : o.getBasePrice()).sum());
        double discount = bundle.getDiscountPercentage() == null ? 0 : bundle.getDiscountPercentage();
        r.finalPrice = round(r.sumPrice * (1 - discount / 100));
        r.childFinalPrice = com.agence.voyage.service.BookingPricing.bundleChild(bundle).doubleValue();
        // Dynamic stock (spec 5.3): the lowest stock among the linked offers.
        Offer limiting = bundle.getOffers().stream()
                .min(Comparator.comparingInt(o -> o.getStock() == null ? 0 : o.getStock()))
                .orElse(null);
        r.stock = limiting == null || limiting.getStock() == null ? 0 : limiting.getStock();
        // Vols et excursions : places restantes réelles (vol daté, meilleur départ d'excursion).
        if (!r.offers.isEmpty() && r.offers.stream().allMatch(o -> o.getType() == OfferType.FLIGHT || o.getType() == OfferType.EXCURSION)) {
            OfferSummary low = r.offers.stream().min(Comparator.comparingInt(o -> o.getStock() == null ? 0 : o.getStock())).orElse(null);
            r.stock = low == null || low.getStock() == null ? 0 : low.getStock();
            r.limitingOfferTitle = low == null ? null : low.getTitle();
        }
        r.limitingOfferTitle = limiting == null ? null : limiting.getTitle();
        // Disponibilité live : chaque composante doit être active et avoir au moins une place / un départ restants.
        if (!bundle.isActive()) { r.buyable = false; r.unavailableReason = "Pack retiré de la vente par l'administration"; }
        else {
            Offer inactive = bundle.getOffers().stream().filter(o -> !Boolean.TRUE.equals(o.getActive())).findFirst().orElse(null);
            if (inactive != null) { r.buyable = false; r.unavailableReason = "Prestation désactivée : " + inactive.getTitle(); }
            else if (r.stock == null || r.stock <= 0) { r.buyable = false; r.unavailableReason = r.limitingOfferTitle == null ? "Plus de place disponible" : "Plus de place sur « " + r.limitingOfferTitle + " »"; }
        }
        return r;
    }

    private static double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public Double getDiscountPercentage() {
        return discountPercentage;
    }

    public Long getCreatedById() {
        return createdById;
    }

    public String getCreatedByName() {
        return createdByName;
    }

    public List<OfferSummary> getOffers() {
        return offers;
    }

    public List<String> getCities() {
        return cities;
    }

    public Double getSumPrice() {
        return sumPrice;
    }

    public Double getFinalPrice() {
        return finalPrice;
    }

    public Integer getStock() {
        return stock;
    }

    public String getLimitingOfferTitle() {
        return limitingOfferTitle;
    }
}
