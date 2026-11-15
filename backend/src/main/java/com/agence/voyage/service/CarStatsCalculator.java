package com.agence.voyage.service;

import com.agence.voyage.dto.stats.StatsDtos.CarStats;
import com.agence.voyage.dto.stats.StatsDtos.DayUtilization;
import com.agence.voyage.dto.stats.StatsDtos.RentalMove;
import com.agence.voyage.entity.BookingItem;
import com.agence.voyage.entity.Car;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.repository.BookingItemRepository;
import com.agence.voyage.repository.OfferRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Indicateurs d'un loueur de voitures sur [from, to[ : taux d'utilisation de la flotte (jours loués / jours-véhicules ouverts),
 * revenu moyen par jour de location, départs et retours des prochains jours.
 */
@Component
@Transactional(readOnly = true)
public class CarStatsCalculator {

    private final OfferRepository offers;
    private final BookingItemRepository items;
    private final ObjectMapper mapper = new ObjectMapper();

    public CarStatsCalculator(OfferRepository offers, BookingItemRepository items) {
        this.offers = offers;
        this.items = items;
    }

    public CarStats compute(Long supplierId, LocalDate from, LocalDate to, LocalDate today) {
        List<Car> cars = offers.findBySupplierId(supplierId).stream()
                .map(org.hibernate.Hibernate::unproxy).filter(o -> o instanceof Car).map(Car.class::cast).toList();
        Map<Long, Car> byId = cars.stream().collect(Collectors.toMap(Car::getId, c -> c));
        List<BookingItem> rentals = cars.isEmpty() ? List.of()
                : items.findRentalsForOffers(byId.keySet(), from.minusDays(60).atStartOfDay(), to.plusDays(1).atStartOfDay());

        long open = 0, sold = 0;
        BigDecimal revenue = BigDecimal.ZERO;
        List<DayUtilization> days = new ArrayList<>();
        for (LocalDate d = from; d.isBefore(to); d = d.plusDays(1)) {
            long dayOpen = 0;
            for (Car c : cars) {
                if (!Boolean.TRUE.equals(c.getActive())) continue;
                OfferAvailability p = CarFleet.period(c, d);
                if (p != null && p.getCapacity() != null) dayOpen += p.getCapacity();
            }
            long daySold = 0;
            for (BookingItem r : rentals) {
                List<LocalDate> dates = CarFleet.dates(r.getServiceStartAt(), r.getServiceEndAt());
                if (!dates.contains(d)) continue;
                int vehicles = r.getQuantity() == null ? 1 : r.getQuantity();
                daySold += vehicles;
                if (r.getLineTotal() != null && !dates.isEmpty()) {
                    revenue = revenue.add(r.getLineTotal().divide(BigDecimal.valueOf(dates.size()), 4, RoundingMode.HALF_UP));
                }
            }
            open += Math.max(dayOpen, daySold);
            sold += daySold;
            days.add(new DayUtilization(d, daySold, Math.max(dayOpen, daySold)));
        }
        BigDecimal rate = open == 0 ? BigDecimal.ZERO : BigDecimal.valueOf(sold * 100).divide(BigDecimal.valueOf(open), 1, RoundingMode.HALF_UP);
        BigDecimal perDay = sold == 0 ? BigDecimal.ZERO : revenue.divide(BigDecimal.valueOf(sold), 2, RoundingMode.HALF_UP);

        List<RentalMove> moves = new ArrayList<>();
        // Retours en retard : véhicule remis, non restitué, heure de retour dépassée.
        LocalDateTime now = LocalDateTime.now(BookingPricing.CASABLANCA_ZONE);
        List<RentalMove> late = rentals.stream()
                .filter(r -> r.getBooking() != null && r.getBooking().getCheckedInAt() != null && r.getBooking().getReturnedAt() == null
                        && r.getBooking().getStatus() != com.agence.voyage.entity.BookingStatus.CANCELLED
                        && r.getServiceEndAt() != null && r.getServiceEndAt().isBefore(now))
                .sorted(Comparator.comparing(BookingItem::getServiceEndAt))
                .map(r -> move(r, "LATE", r.getServiceEndAt(), field(r.getTravelCriteria(), "dropoff", "dropoffLocation"), r.getQuantity() == null ? 1 : r.getQuantity()))
                .toList();
        int pickupsToday = 0, returnsToday = 0;
        for (BookingItem r : rentals) {
            if (r.getBooking() == null || r.getBooking().getStatus() == com.agence.voyage.entity.BookingStatus.COMPLETED && r.getBooking().getReturnedAt() != null) continue;
            int vehicles = r.getQuantity() == null ? 1 : r.getQuantity();
            String pickup = field(r.getTravelCriteria(), "pickup", "pickupLocation");
            String dropoff = field(r.getTravelCriteria(), "dropoff", "dropoffLocation");
            LocalDateTime start = r.getServiceStartAt(), end = r.getServiceEndAt();
            if (start != null && !start.toLocalDate().isBefore(today) && start.toLocalDate().isBefore(today.plusDays(7)) && r.getBooking().getCheckedInAt() == null) {
                moves.add(move(r, "PICKUP", start, pickup, vehicles));
                if (start.toLocalDate().equals(today)) pickupsToday += vehicles;
            }
            if (end != null && !end.toLocalDate().isBefore(today) && end.toLocalDate().isBefore(today.plusDays(7)) && r.getBooking().getReturnedAt() == null) {
                moves.add(move(r, "RETURN", end, dropoff == null ? pickup : dropoff, vehicles));
                if (end.toLocalDate().equals(today)) returnsToday += vehicles;
            }
        }
        moves.sort(Comparator.comparing(RentalMove::at));
        return new CarStats(rate, sold, open, perDay, pickupsToday, returnsToday, cars.size(),
                cars.stream().mapToInt(c -> c.getFleetSize() == null ? 1 : c.getFleetSize()).sum(),
                moves.stream().limit(12).toList(), days, late);
    }

    private static RentalMove move(BookingItem r, String kind, LocalDateTime at, String place, int vehicles) {
        return new RentalMove(r.getBooking().getId(), r.getBooking().getReference(),
                r.getBooking().getClient() == null ? null : r.getBooking().getClient().getFullName(),
                r.getTitleSnapshot(), kind, at, place, vehicles);
    }

    private String field(String json, String... keys) {
        try {
            JsonNode n = mapper.readTree(json == null ? "{}" : json);
            for (String k : keys) {
                String s = n.path(k).asText("").trim();
                if (!s.isEmpty()) return s;
            }
        } catch (Exception ignored) { /* critères illisibles */ }
        return null;
    }
}
