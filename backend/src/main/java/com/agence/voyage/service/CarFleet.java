package com.agence.voyage.service;

import com.agence.voyage.entity.BookingItem;
import com.agence.voyage.entity.Car;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ErrorCode;
import com.agence.voyage.repository.BookingItemRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Location de voiture : flotte, occupation jour par jour et prix au jour.
 *
 * Une location ne décrémente jamais la capacité des périodes. La capacité d'une période est le nombre de
 * véhicules ouverts à la location ces jours-là (au plus la flotte) ; un jour D est occupé par toute location
 * active (en attente ou confirmée) dont les jours facturés contiennent D. Une location occupe et facture
 * chaque journée de 24 h commencée : prise le 17 à 10 h et rendue le 19 à 10 h, la voiture est louée
 * 2 jours (17 et 18) et redevient disponible le 19.
 */
@Component
public class CarFleet {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private final BookingItemRepository items;
    private final ObjectMapper mapper = new ObjectMapper();

    public CarFleet(BookingItemRepository items) {
        this.items = items;
    }

    /** Devis : jours facturés, location (somme des prix du jour), supplément de restitution, prix par véhicule, véhicules libres, refus éventuel. */
    public record Quote(int days, List<LocalDate> dates, BigDecimal rental, BigDecimal oneWayFee, BigDecimal perVehicle,
                        int available, String problem) {
        public boolean ok() { return problem == null; }
        public BigDecimal total(int vehicles) { return BookingPricing.money(perVehicle.multiply(BigDecimal.valueOf(vehicles))); }
    }

    /** Jours facturés : toute journée de 24 h commencée est due (au moins 1). */
    public static int days(LocalDateTime start, LocalDateTime end) {
        if (start == null || end == null || !end.isAfter(start)) return 1;
        long minutes = Duration.between(start, end).toMinutes();
        return (int) Math.max(1, (minutes + 1439) / 1440);
    }

    /** Jours calendaires occupés (et facturés) par une location. */
    public static List<LocalDate> dates(LocalDateTime start, LocalDateTime end) {
        List<LocalDate> out = new ArrayList<>();
        if (start == null) return out;
        int n = days(start, end);
        for (int i = 0; i < n; i++) out.add(start.toLocalDate().plusDays(i));
        return out;
    }

    /** Une période couvre le jour D si elle commence au plus tard ce jour et se termine après son début. */
    public static boolean covers(OfferAvailability a, LocalDate day) {
        return a != null && a.getStartAt() != null && a.getEndAt() != null && day != null
                && !a.getStartAt().toLocalDate().isAfter(day) && a.getEndAt().isAfter(day.atStartOfDay());
    }

    public static OfferAvailability period(Car car, LocalDate day) {
        if (car.getAvailabilities() == null) return null;
        return car.getAvailabilities().stream().filter(a -> covers(a, day))
                .min(Comparator.comparing(a -> a.getId() == null ? Long.MAX_VALUE : a.getId())).orElse(null);
    }

    /** Prix d'un jour : prix de la période s'il est défini, sinon le prix par jour de l'offre. */
    public static BigDecimal dayPrice(Car car, OfferAvailability period) {
        if (period != null && period.getCustomPricePerNight() != null) return period.getCustomPricePerNight();
        return BigDecimal.valueOf(car.getBasePrice() == null ? 0 : car.getBasePrice());
    }

    private static int vehicles(BookingItem r) {
        return r.getQuantity() == null ? 1 : r.getQuantity();
    }

    /** Véhicules loués le jour D parmi les locations fournies. */
    public static int bookedOn(List<BookingItem> rentals, LocalDate day) {
        int n = 0;
        for (BookingItem r : rentals) {
            if (r.getServiceStartAt() == null) continue;
            if (dates(r.getServiceStartAt(), r.getServiceEndAt()).contains(day)) n += vehicles(r);
        }
        return n;
    }

    /** Locations actives (en attente ou confirmées) d'une voiture qui occupent un jour de [from, to[. */
    public List<BookingItem> rentals(Long offerId, LocalDate from, LocalDate to) {
        if (offerId == null) return List.of();
        return items.findActiveRentals(offerId, from.atStartOfDay(), to.atStartOfDay());
    }

    /** Véhicules réservés au maximum sur un jour de [from, to[. */
    public int maxBooked(Car car, LocalDate from, LocalDate to) {
        List<BookingItem> list = rentals(car.getId(), from, to);
        int max = 0;
        for (LocalDate d = from; d.isBefore(to); d = d.plusDays(1)) max = Math.max(max, bookedOn(list, d));
        return max;
    }

    /** Vrai si la restitution se fait ailleurs qu'au lieu de prise en charge (critères JSON). */
    public boolean differentDropoff(String json) {
        try {
            JsonNode n = mapper.readTree(json == null ? "{}" : json);
            String pickup = n.path("pickup").asText(n.path("pickupLocation").asText("")).trim();
            String drop = n.path("dropoff").asText(n.path("dropoffLocation").asText("")).trim();
            return !drop.isEmpty() && !pickup.isEmpty() && !drop.equalsIgnoreCase(pickup);
        } catch (Exception e) {
            return false;
        }
    }

    /**
     * Devis d'une location : chaque jour doit être ouvert et compter assez de véhicules libres
     * (réservations existantes et {@code pending} — autres lignes du même panier ou de la même réservation — déduites).
     */
    public Quote quote(Car car, LocalDateTime start, LocalDateTime end, int vehicles, boolean differentDropoff, List<BookingItem> pending) {
        int days = days(start, end);
        List<LocalDate> dates = dates(start, end);
        String problem = null;
        int minDays = car.getMinimumRentalDays() == null ? 1 : car.getMinimumRentalDays();
        if (days < minDays) problem = "Durée minimale de location : " + minDays + " jour(s)";
        List<BookingItem> existing = car.getId() == null || dates.isEmpty() ? List.of()
                : rentals(car.getId(), dates.get(0), dates.get(dates.size() - 1).plusDays(1));
        List<BookingItem> others = pending == null ? List.of() : pending;
        BigDecimal rental = BigDecimal.ZERO;
        int available = Integer.MAX_VALUE;
        for (LocalDate d : dates) {
            OfferAvailability p = period(car, d);
            if (p == null) {
                available = 0;
                if (problem == null) problem = "Le véhicule n'est pas proposé à la location le " + DAY.format(d);
                rental = rental.add(dayPrice(car, null));
                continue;
            }
            int free = (p.getCapacity() == null ? 0 : p.getCapacity()) - bookedOn(existing, d) - bookedOn(others, d);
            available = Math.min(available, Math.max(0, free));
            rental = rental.add(dayPrice(car, p));
        }
        if (available == Integer.MAX_VALUE) available = 0;
        if (problem == null && available < vehicles) {
            problem = available == 0 ? "Aucun véhicule disponible sur ces dates" : "Plus que " + available + " véhicule(s) disponible(s) sur ces dates";
        }
        BigDecimal fee = differentDropoff && car.getOneWayFee() != null ? BigDecimal.valueOf(car.getOneWayFee()) : BigDecimal.ZERO;
        rental = BookingPricing.money(rental);
        return new Quote(days, dates, rental, BookingPricing.money(fee), BookingPricing.money(rental.add(fee)), available, problem);
    }

    /** Lève une erreur métier si le devis est refusé. */
    public static void require(Quote q) {
        if (q.ok()) return;
        ErrorCode code = q.problem().startsWith("Durée") || q.problem().startsWith("Le véhicule") ? ErrorCode.AVAILABILITY_NOT_COVERED : ErrorCode.CAPACITY_EXCEEDED;
        throw new BusinessException(code, q.problem());
    }

    /** Après modification des périodes : chaque jour déjà loué doit rester ouvert avec assez de véhicules. */
    public void assertRentalsCovered(Car car) {
        if (car.getId() == null) return;
        LocalDate today = LocalDate.now(BookingPricing.CASABLANCA_ZONE);
        List<BookingItem> list = rentals(car.getId(), today, today.plusYears(3));
        for (BookingItem r : list) {
            for (LocalDate d : dates(r.getServiceStartAt(), r.getServiceEndAt())) {
                if (d.isBefore(today)) continue;
                OfferAvailability p = period(car, d);
                int booked = bookedOn(list, d);
                if (p == null || p.getCapacity() == null || p.getCapacity() < booked) {
                    throw new BusinessException("Le " + DAY.format(d) + ", " + booked + " véhicule(s) sont déjà loués : ce jour doit rester ouvert avec au moins " + booked + " véhicule(s)");
                }
            }
        }
    }

    /** Planning de la flotte : pour chaque jour de [from, to[, véhicules ouverts, loués, prix, départs et retours. */
    public record Grid(Long offerId, String title, int fleetSize, BigDecimal basePrice, LocalDate from, LocalDate to, List<Day> days) {}
    /** capacity null : jour fermé à la location. */
    public record Day(LocalDate date, Integer capacity, int booked, BigDecimal price, boolean customPrice, int pickups, int returns) {}

    public Grid grid(Car car, LocalDate from, LocalDate to) {
        List<BookingItem> list = rentals(car.getId(), from.minusDays(60), to);
        List<Day> out = new ArrayList<>();
        for (LocalDate d = from; d.isBefore(to); d = d.plusDays(1)) {
            OfferAvailability p = period(car, d);
            LocalDate day = d;
            int pickups = list.stream().filter(r -> r.getServiceStartAt().toLocalDate().equals(day)).mapToInt(CarFleet::vehicles).sum();
            int returns = list.stream().filter(r -> r.getServiceEndAt() != null && r.getServiceEndAt().toLocalDate().equals(day)).mapToInt(CarFleet::vehicles).sum();
            out.add(new Day(d, p == null ? null : p.getCapacity(), bookedOn(list, d), p == null ? null : dayPrice(car, p),
                    p != null && p.getCustomPricePerNight() != null, pickups, returns));
        }
        return new Grid(car.getId(), car.getTitle(), car.getFleetSize() == null ? 1 : car.getFleetSize(),
                BigDecimal.valueOf(car.getBasePrice() == null ? 0 : car.getBasePrice()), from, to, out);
    }
}
