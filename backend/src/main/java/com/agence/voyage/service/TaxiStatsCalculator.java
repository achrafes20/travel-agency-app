package com.agence.voyage.service;

import com.agence.voyage.dto.stats.StatsDtos.DayUtilization;
import com.agence.voyage.dto.stats.StatsDtos.Ride;
import com.agence.voyage.dto.stats.StatsDtos.TaxiStats;
import com.agence.voyage.entity.BookingItem;
import com.agence.voyage.entity.BookingStatus;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.entity.TaxiTransfer;
import com.agence.voyage.repository.BookingItemRepository;
import com.agence.voyage.repository.OfferRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Indicateurs d'un transporteur : courses d'aujourd'hui et de demain, prochaines courses (aller et retour séparés),
 * et utilisation de la flotte jour par jour (véhicules occupés au plus fort de la journée / véhicules en service).
 */
@Component
@Transactional(readOnly = true)
public class TaxiStatsCalculator {

    private final OfferRepository offers;
    private final BookingItemRepository items;
    private final ObjectMapper mapper = new ObjectMapper();

    public TaxiStatsCalculator(OfferRepository offers, BookingItemRepository items) {
        this.offers = offers;
        this.items = items;
    }

    public TaxiStats compute(Long supplierId, LocalDate from, LocalDate to, LocalDate today) {
        List<TaxiTransfer> taxis = offers.findBySupplierId(supplierId).stream()
                .map(org.hibernate.Hibernate::unproxy).filter(o -> o instanceof TaxiTransfer).map(TaxiTransfer.class::cast).toList();
        Map<Long, TaxiTransfer> byId = taxis.stream().collect(Collectors.toMap(TaxiTransfer::getId, t -> t));
        List<BookingItem> rides = taxis.isEmpty() ? List.of()
                : items.findRentalsForOffers(byId.keySet(), from.minusDays(1).atStartOfDay(), to.plusDays(1).atStartOfDay());
        List<BookingItem> active = rides.stream().filter(r -> r.getBooking().getStatus() != BookingStatus.COMPLETED || r.getServiceEndAt().isAfter(LocalDateTime.now(BookingPricing.CASABLANCA_ZONE))).toList();

        List<Ride> legs = new ArrayList<>();
        for (BookingItem r : rides) {
            TaxiTransfer t = r.getOffer() == null ? null : byId.get(r.getOffer().getId());
            if (t == null) continue;
            JsonNode n = json(r.getTravelCriteria());
            int passengers = number(n, 1, "taxiPassengers", "passengers", "travelers");
            String flight = text(n, "flightNumber");
            String a = text(n, "taxiFrom"), b = text(n, "taxiTo");
            if (a == null) a = t.getPickupLocation();
            if (b == null) b = t.getDropoffLocation();
            for (TaxiFleet.Leg l : TaxiFleet.legs(t, r.getServiceStartAt(), r.getServiceEndAt())) {
                boolean back = "Retour".equals(l.label());
                legs.add(new Ride(r.getBooking().getId(), r.getBooking().getReference(),
                        r.getBooking().getClient() == null ? null : r.getBooking().getClient().getFullName(), t.getTitle(), l.label(), l.pickupAt(),
                        back ? b : a, back ? a : b, passengers, r.getQuantity() == null ? 1 : r.getQuantity(), back ? null : flight,
                        r.getBooking().getStatus().name(), back ? r.getBooking().getReturnedAt() != null : r.getBooking().getCheckedInAt() != null));
            }
        }
        legs.sort(Comparator.comparing(Ride::at));
        int todayCount = (int) legs.stream().filter(l -> l.at().toLocalDate().equals(today)).count();
        int tomorrowCount = (int) legs.stream().filter(l -> l.at().toLocalDate().equals(today.plusDays(1))).count();
        LocalDateTime now = LocalDateTime.now(BookingPricing.CASABLANCA_ZONE);
        List<Ride> upcoming = legs.stream().filter(l -> !l.at().isBefore(now.minusHours(2)) && l.at().isBefore(today.plusDays(7).atStartOfDay())).limit(15).toList();
        long passengers7 = upcoming.stream().mapToLong(Ride::passengers).sum();

        List<DayUtilization> days = new ArrayList<>();
        long busySum = 0, openSum = 0;
        for (LocalDate d = from; d.isBefore(to); d = d.plusDays(1)) {
            long open = 0, busy = 0;
            for (TaxiTransfer t : taxis) {
                if (!Boolean.TRUE.equals(t.getActive())) continue;
                OfferAvailability p = TaxiFleet.period(t, d.atTime(12, 0));
                if (p != null && p.getCapacity() != null) open += p.getCapacity();
                List<BookingItem> own = active.stream().filter(r -> r.getOffer() != null && t.getId().equals(r.getOffer().getId())).toList();
                busy += TaxiFleet.busy(t, own, d.atStartOfDay(), d.plusDays(1).atStartOfDay());
            }
            days.add(new DayUtilization(d, busy, Math.max(open, busy)));
            busySum += busy; openSum += Math.max(open, busy);
        }
        java.math.BigDecimal rate = openSum == 0 ? java.math.BigDecimal.ZERO
                : java.math.BigDecimal.valueOf(busySum * 100).divide(java.math.BigDecimal.valueOf(openSum), 1, java.math.RoundingMode.HALF_UP);
        int fleet = taxis.stream().mapToInt(t -> t.getFleetSize() == null ? 1 : t.getFleetSize()).sum();
        return new TaxiStats(todayCount, tomorrowCount, upcoming.size(), passengers7, fleet, taxis.size(), rate, upcoming, days);
    }

    private JsonNode json(String s) {
        try { return mapper.readTree(s == null ? "{}" : s); } catch (Exception e) { return mapper.createObjectNode(); }
    }
    private static String text(JsonNode n, String... keys) {
        for (String k : keys) { String v = n.path(k).asText("").trim(); if (!v.isEmpty()) return v; }
        return null;
    }
    private static int number(JsonNode n, int fallback, String... keys) {
        String v = text(n, keys);
        return v != null && v.matches("[0-9]{1,3}") ? Integer.parseInt(v) : fallback;
    }
}
