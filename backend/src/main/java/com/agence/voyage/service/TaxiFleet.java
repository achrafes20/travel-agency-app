package com.agence.voyage.service;

import com.agence.voyage.entity.BookingItem;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.entity.TaxiTransfer;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ErrorCode;
import com.agence.voyage.repository.BookingItemRepository;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Taxis et transferts : flotte occupée trajet par trajet.
 *
 * Une course ne décrémente jamais la capacité des périodes. Chaque trajet (aller, puis retour pour un aller-retour)
 * occupe ses véhicules de l'heure de prise en charge jusqu'à l'arrivée estimée, plus une marge de {@link #BUFFER_MINUTES}
 * minutes ; la capacité d'une période est le nombre de véhicules en service ce jour-là (au plus la flotte).
 * Une ligne de réservation porte {@code serviceStartAt} = prise en charge aller et {@code serviceEndAt} = arrivée
 * du dernier trajet : un aller-retour se reconnaît à une durée supérieure à celle d'un trajet.
 */
@Component
public class TaxiFleet {

    /** Marge après chaque trajet (retour du chauffeur, préparation). */
    public static final int BUFFER_MINUTES = 30;
    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("dd/MM/yyyy 'à' HH:mm");
    private final BookingItemRepository items;

    public TaxiFleet(BookingItemRepository items) {
        this.items = items;
    }

    /** Un trajet : prise en charge, arrivée estimée et libération du véhicule. */
    public record Leg(String label, LocalDateTime pickupAt, LocalDateTime arrivalAt) {
        LocalDateTime freeAt() { return arrivalAt.plusMinutes(BUFFER_MINUTES); }
    }

    public record Quote(boolean roundTrip, int vehicles, int passengers, BigDecimal perVehicle, BigDecimal total,
                        int available, List<Leg> legs, String problem) {
        public boolean ok() { return problem == null; }
    }

    public static int minutes(TaxiTransfer t) {
        return t.getTripMinutes() == null || t.getTripMinutes() < 1 ? 60 : t.getTripMinutes();
    }

    /** Véhicules nécessaires pour un groupe : un véhicule par tranche de « passagers max ». */
    public static int vehiclesFor(TaxiTransfer t, int passengers) {
        int max = t.getMaxPassengers() == null || t.getMaxPassengers() < 1 ? 4 : t.getMaxPassengers();
        return Math.max(1, (passengers + max - 1) / max);
    }

    /** Prix par véhicule : un trajet, ou l'aller-retour (prix dédié, sinon deux trajets). */
    public static BigDecimal pricePerVehicle(TaxiTransfer t, boolean roundTrip) {
        BigDecimal one = BigDecimal.valueOf(t.getBasePrice() == null ? 0 : t.getBasePrice());
        if (!roundTrip) return BookingPricing.money(one);
        return BookingPricing.money(t.getRoundTripPrice() != null ? BigDecimal.valueOf(t.getRoundTripPrice()) : one.multiply(BigDecimal.valueOf(2)));
    }

    /** Trajets d'une ligne de réservation (à partir de ses dates de service). */
    public static List<Leg> legs(TaxiTransfer t, LocalDateTime start, LocalDateTime end) {
        List<Leg> out = new ArrayList<>();
        if (start == null) return out;
        int trip = minutes(t);
        out.add(new Leg("Aller", start, start.plusMinutes(trip)));
        if (end != null && end.isAfter(start.plusMinutes(trip + 1L))) {
            out.add(new Leg("Retour", end.minusMinutes(trip), end));
        }
        return out;
    }

    public static boolean roundTrip(TaxiTransfer t, LocalDateTime start, LocalDateTime end) {
        return legs(t, start, end).size() > 1;
    }

    /** Une période couvre un trajet si elle contient sa prise en charge. */
    public static OfferAvailability period(TaxiTransfer t, LocalDateTime at) {
        if (t.getAvailabilities() == null) return null;
        return t.getAvailabilities().stream()
                .filter(a -> a.getStartAt() != null && a.getEndAt() != null && !a.getStartAt().isAfter(at) && a.getEndAt().isAfter(at))
                .min(Comparator.comparing(a -> a.getId() == null ? Long.MAX_VALUE : a.getId())).orElse(null);
    }

    private static int vehicles(BookingItem i) {
        return i.getQuantity() == null ? 1 : i.getQuantity();
    }

    /** Nombre maximal de véhicules occupés simultanément pendant [from, to[ par les courses fournies. */
    static int busy(TaxiTransfer t, List<BookingItem> rides, LocalDateTime from, LocalDateTime to) {
        List<long[]> events = new ArrayList<>();
        for (BookingItem r : rides) {
            for (Leg l : legs(t, r.getServiceStartAt(), r.getServiceEndAt())) {
                LocalDateTime s = l.pickupAt().isBefore(from) ? from : l.pickupAt();
                LocalDateTime e = l.freeAt().isAfter(to) ? to : l.freeAt();
                if (!e.isAfter(s)) continue;
                events.add(new long[]{s.toEpochSecond(java.time.ZoneOffset.UTC), vehicles(r)});
                events.add(new long[]{e.toEpochSecond(java.time.ZoneOffset.UTC), -vehicles(r)});
            }
        }
        events.sort((a, b) -> a[0] != b[0] ? Long.compare(a[0], b[0]) : Long.compare(a[1], b[1]));
        int current = 0, max = 0;
        for (long[] ev : events) { current += (int) ev[1]; max = Math.max(max, current); }
        return max;
    }

    /** Courses actives (en attente ou confirmées) d'un transfert qui touchent [from, to[. */
    public List<BookingItem> rides(Long offerId, LocalDateTime from, LocalDateTime to) {
        if (offerId == null) return List.of();
        return items.findActiveRentals(offerId, from, to);
    }

    /**
     * Devis : véhicules nécessaires pour les passagers, prix, et pour chaque trajet un nombre suffisant de véhicules
     * libres (courses existantes et {@code pending} — autres lignes du même panier ou de la même réservation — déduites).
     */
    public Quote quote(TaxiTransfer t, LocalDateTime departure, LocalDateTime returnAt, int passengers, List<BookingItem> pending) {
        int vehicles = vehiclesFor(t, Math.max(1, passengers));
        int trip = minutes(t);
        boolean round = returnAt != null;
        List<Leg> legs = new ArrayList<>();
        legs.add(new Leg("Aller", departure, departure.plusMinutes(trip)));
        String problem = null;
        if (round) {
            if (!returnAt.isAfter(departure.plusMinutes(trip))) problem = "Le retour doit avoir lieu après l'arrivée de l'aller (trajet d'environ " + trip + " min)";
            else legs.add(new Leg("Retour", returnAt, returnAt.plusMinutes(trip)));
        }
        int fleet = t.getFleetSize() == null ? 1 : t.getFleetSize();
        if (problem == null && vehicles > fleet) {
            problem = "Ce transfert accepte au plus " + fleet * (t.getMaxPassengers() == null ? 4 : t.getMaxPassengers()) + " passagers (" + fleet + " véhicule(s))";
        }
        int available = Integer.MAX_VALUE;
        if (t.getId() != null) {
            LocalDateTime from = departure.minusDays(1), to = legs.get(legs.size() - 1).freeAt().plusDays(1);
            List<BookingItem> existing = new ArrayList<>(rides(t.getId(), from, to));
            if (pending != null) existing.addAll(pending);
            for (Leg l : legs) {
                OfferAvailability p = period(t, l.pickupAt());
                if (p == null) {
                    available = 0;
                    if (problem == null) problem = "Aucun véhicule en service le " + WHEN.format(l.pickupAt());
                    continue;
                }
                int free = (p.getCapacity() == null ? 0 : p.getCapacity()) - busy(t, existing, l.pickupAt(), l.freeAt());
                available = Math.min(available, Math.max(0, free));
            }
        }
        if (available == Integer.MAX_VALUE) available = fleet;
        if (problem == null && available < vehicles) {
            problem = available == 0 ? "Aucun véhicule libre à cet horaire" : "Plus que " + available + " véhicule(s) libre(s) à cet horaire, " + vehicles + " nécessaire(s)";
        }
        BigDecimal per = pricePerVehicle(t, round);
        return new Quote(round, vehicles, passengers, per, BookingPricing.money(per.multiply(BigDecimal.valueOf(vehicles))), available, legs, problem);
    }

    public static void require(Quote q) {
        if (q.ok()) return;
        ErrorCode code = q.problem().startsWith("Aucun véhicule en service") || q.problem().startsWith("Le retour") ? ErrorCode.AVAILABILITY_NOT_COVERED : ErrorCode.CAPACITY_EXCEEDED;
        throw new BusinessException(code, q.problem());
    }

    /** Véhicules occupés au maximum un jour donné. */
    public int maxBusy(TaxiTransfer t, LocalDate from, LocalDate to) {
        List<BookingItem> list = rides(t.getId(), from.atStartOfDay().minusDays(1), to.atStartOfDay());
        int max = 0;
        for (LocalDate d = from; d.isBefore(to); d = d.plusDays(1)) max = Math.max(max, busy(t, list, d.atStartOfDay(), d.plusDays(1).atStartOfDay()));
        return max;
    }

    /** Après modification des périodes : chaque course à venir doit garder assez de véhicules en service. */
    public void assertRidesCovered(TaxiTransfer t) {
        if (t.getId() == null) return;
        LocalDateTime now = LocalDateTime.now(BookingPricing.CASABLANCA_ZONE);
        List<BookingItem> list = rides(t.getId(), now, now.plusYears(3));
        for (BookingItem r : list) {
            for (Leg l : legs(t, r.getServiceStartAt(), r.getServiceEndAt())) {
                if (l.pickupAt().isBefore(now)) continue;
                OfferAvailability p = period(t, l.pickupAt());
                int busy = busy(t, list, l.pickupAt(), l.freeAt());
                if (p == null || p.getCapacity() == null || p.getCapacity() < busy) {
                    throw new BusinessException("Le " + WHEN.format(l.pickupAt()) + ", " + busy + " véhicule(s) sont déjà réservés : ce jour doit rester ouvert avec au moins " + busy + " véhicule(s)");
                }
            }
        }
    }

    /** Planning : pour chaque jour, véhicules en service, véhicules occupés au maximum et nombre de trajets. */
    public CarFleet.Grid grid(TaxiTransfer t, LocalDate from, LocalDate to) {
        List<BookingItem> list = rides(t.getId(), from.atStartOfDay().minusDays(1), to.atStartOfDay());
        List<CarFleet.Day> out = new ArrayList<>();
        for (LocalDate d = from; d.isBefore(to); d = d.plusDays(1)) {
            OfferAvailability p = period(t, d.atTime(12, 0));
            if (p == null) p = period(t, d.atStartOfDay());
            LocalDate day = d;
            int pickups = list.stream().mapToInt(r -> (int) legs(t, r.getServiceStartAt(), r.getServiceEndAt()).stream()
                    .filter(l -> l.pickupAt().toLocalDate().equals(day)).count()).sum();
            out.add(new CarFleet.Day(d, p == null ? null : p.getCapacity(), busy(t, list, d.atStartOfDay(), d.plusDays(1).atStartOfDay()),
                    null, false, pickups, 0));
        }
        return new CarFleet.Grid(t.getId(), t.getTitle(), t.getFleetSize() == null ? 1 : t.getFleetSize(),
                BigDecimal.valueOf(t.getBasePrice() == null ? 0 : t.getBasePrice()), from, to, out);
    }
}
