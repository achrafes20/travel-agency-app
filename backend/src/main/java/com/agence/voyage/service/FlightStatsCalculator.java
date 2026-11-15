package com.agence.voyage.service;

import com.agence.voyage.dto.stats.StatsDtos.FlightDeparture;
import com.agence.voyage.dto.stats.StatsDtos.FlightStats;
import com.agence.voyage.entity.Flight;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.repository.BookingAllocationRepository;
import com.agence.voyage.repository.OfferRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Indicateurs d'une compagnie (fournisseur de vols) : départs à venir, sièges vendus / restants, taux de remplissage.
 * Sièges restants = capacité courante de la disponibilité couvrant le vol ; sièges vendus = allocations non restituées.
 */
@Component
@Transactional(readOnly = true)
public class FlightStatsCalculator {

    private final OfferRepository offers;
    private final BookingAllocationRepository allocations;

    public FlightStatsCalculator(OfferRepository offers, BookingAllocationRepository allocations) {
        this.offers = offers;
        this.allocations = allocations;
    }

    public FlightStats compute(Long supplierId, LocalDate from, LocalDate until) { return compute(supplierId, from, until, 8); }

    public FlightStats compute(Long supplierId, LocalDate from, LocalDate until, int limit) {
        List<FlightDeparture> legs = new ArrayList<>();
        for (var offer : offers.findBySupplierId(supplierId)) {
            if (!(org.hibernate.Hibernate.unproxy(offer) instanceof Flight f) || !Boolean.TRUE.equals(f.getActive())) continue;
            addLeg(legs, f, "Aller", f.getDepartureDateTime(), f.getArrivalDateTime(), f.getDepartureAirport(), f.getArrivalAirport(), from, until);
            if (Boolean.TRUE.equals(f.getRoundTrip())) {
                addLeg(legs, f, "Retour", f.getReturnDepartureDateTime(), f.getReturnArrivalDateTime(), f.getArrivalAirport(), f.getDepartureAirport(), from, until);
            }
        }
        legs.sort(Comparator.comparing(FlightDeparture::departureAt));
        long sold = legs.stream().mapToLong(FlightDeparture::sold).sum();
        long offered = legs.stream().mapToLong(l -> l.sold() + l.remaining()).sum();
        BigDecimal load = offered == 0 ? BigDecimal.ZERO
                : BigDecimal.valueOf(sold * 100).divide(BigDecimal.valueOf(offered), 1, RoundingMode.HALF_UP);
        return new FlightStats(legs.size(), sold, offered, load, legs.stream().limit(limit).toList());
    }

    private void addLeg(List<FlightDeparture> legs, Flight f, String leg, LocalDateTime dep, LocalDateTime arr,
                        String origin, String destination, LocalDate from, LocalDate until) {
        if (dep == null || dep.toLocalDate().isBefore(from) || !dep.toLocalDate().isBefore(until)) return;
        LocalDateTime end = arr == null ? dep.plusHours(1) : arr;
        OfferAvailability period = f.getAvailabilities().stream()
                .filter(a -> !a.getStartAt().isAfter(dep) && !a.getEndAt().isBefore(end)).findFirst().orElse(null);
        long remaining = period == null || period.getCapacity() == null ? 0 : period.getCapacity();
        long sold = period == null ? 0 : allocations.consumed(period.getId());
        legs.add(new FlightDeparture(f.getId(), f.getTitle(), f.getFlightNumber(), leg, dep,
                (origin == null ? "?" : origin) + " → " + (destination == null ? "?" : destination), sold, remaining));
    }
}
