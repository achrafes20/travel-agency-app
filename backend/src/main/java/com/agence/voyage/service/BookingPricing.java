package com.agence.voyage.service;

import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ErrorCode;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Logique de tarification pour Atlas Voyage.
 * Offres simples : unité.
 * Hôtels : séjour par nuit (somme des nuits [arrivée incluse, départ exclu], custom_price_per_night si présent,
 * arrondi DECIMAL(12,2) HALF_UP en MAD, multiplié par le nombre de chambres).
 */
public final class BookingPricing {

    public static final ZoneId CASABLANCA_ZONE = ZoneId.of("Africa/Casablanca");

    private BookingPricing() {}

    public static BigDecimal money(BigDecimal value) {
        if (value == null) return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal offer(Offer offer) {
        return money(BigDecimal.valueOf(offer.getBasePrice()));
    }

    public static BigDecimal bundle(Bundle bundle) {
        BigDecimal sum = bundle.getOffers().stream()
                .map(BookingPricing::offer)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return money(sum.multiply(BigDecimal.valueOf(100 - (bundle.getDiscountPercentage() == null ? 0 : bundle.getDiscountPercentage())))
                .divide(BigDecimal.valueOf(100), 8, RoundingMode.HALF_UP));
    }

    /** Coefficient de remise d'un pack (ex. 0,90 pour −10 %). */
    public static BigDecimal bundleFactor(Bundle bundle) {
        double d = bundle.getDiscountPercentage() == null ? 0 : bundle.getDiscountPercentage();
        return BigDecimal.valueOf(100 - d).divide(BigDecimal.valueOf(100), 8, RoundingMode.HALF_UP);
    }

    /** Prix enfant (2 à 11 ans) d'une prestation : prix enfant du vol ou de l'excursion, sinon prix adulte. */
    public static BigDecimal childBase(Offer offer) {
        Object real = org.hibernate.Hibernate.unproxy(offer);
        Double child = real instanceof com.agence.voyage.entity.Flight f ? f.getChildPrice()
                : real instanceof com.agence.voyage.entity.Excursion e ? e.getChildPrice() : null;
        return child != null ? BigDecimal.valueOf(child) : offer(offer);
    }

    /** Part enfant d'une prestation dans un pack (remise appliquée). */
    public static BigDecimal bundleChildShare(Bundle bundle, Offer offer) {
        return money(childBase(offer).multiply(bundleFactor(bundle)));
    }

    /** Prix enfant d'un pack : somme des parts enfant de ses prestations. */
    public static BigDecimal bundleChild(Bundle bundle) {
        return money(bundle.getOffers().stream().map(o -> bundleChildShare(bundle, o)).reduce(BigDecimal.ZERO, BigDecimal::add));
    }

    /** Prix plein d'un pack, sans remise : ce que perçoivent les fournisseurs. */
    public static BigDecimal bundleFull(Bundle bundle, int adults, int children) {
        BigDecimal a = bundle.getOffers().stream().map(BookingPricing::offer).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal c = bundle.getOffers().stream().map(BookingPricing::childBase).reduce(BigDecimal.ZERO, BigDecimal::add);
        return money(a.multiply(BigDecimal.valueOf(adults)).add(c.multiply(BigDecimal.valueOf(children))));
    }

    /** Remise d'un pack, financée par Atlas Voyage : prix plein − prix du pack. */
    public static BigDecimal bundleDiscount(Bundle bundle, int adults, int children) {
        return money(bundleFull(bundle, adults, children).subtract(bundleTotal(bundle, adults, children)).max(BigDecimal.ZERO));
    }

    /** Total d'un pack : adultes au prix du pack, enfants au prix enfant du pack. */
    public static BigDecimal bundleTotal(Bundle bundle, int adults, int children) {
        return money(bundle(bundle).multiply(BigDecimal.valueOf(adults)).add(bundleChild(bundle).multiply(BigDecimal.valueOf(children))));
    }

    public static BigDecimal discount(PromoCode code, BigDecimal subtotal) {
        if (code == null) return money(BigDecimal.ZERO);
        BigDecimal raw = code.getDiscountType() == DiscountType.PERCENTAGE
                ? subtotal.multiply(code.getValue()).divide(BigDecimal.valueOf(100), 8, RoundingMode.HALF_UP)
                : code.getValue();
        return money(raw.min(subtotal).max(BigDecimal.ZERO));
    }

    public record HotelNightPricing(
            LocalDate nightDate,
            BigDecimal pricePerNight,
            Long availabilityId,
            Integer minStayNights
    ) {}

    public record HotelStayPricing(
            HotelRoomType roomType,
            LocalDate checkInDate,
            LocalDate checkOutDate,
            int nights,
            int rooms,
            int adults,
            int children,
            BigDecimal pricePerRoom,
            BigDecimal totalPrice,
            List<HotelNightPricing> nightBreakdown
    ) {}

    /**
     * Calcule le prix d'un séjour à l'hôtel par nuit selon les périodes de disponibilité du type de chambre.
     *
     * Règles :
     * 1. Toute nuit non couverte par une disponibilité active du type de chambre => REFUS (exception AVAILABILITY_NOT_COVERED).
     * 2. Le prix d'une nuit est customPricePerNight si non nul, sinon pricePerNight du type de chambre.
     * 3. Total chambre = somme des prix de chaque nuit [checkInDate, checkOutDate[.
     * 4. Total séjour = Total chambre * rooms, arrondi DECIMAL(12,2) HALF_UP en MAD.
     * 5. Durée du séjour < min_stay_nights de la période d'arrivée => REFUS (exception INVALID_TRAVEL_CRITERIA).
     * 6. Durée du séjour > maxStayNights (configurable, ex: 30) => REFUS (exception INVALID_TRAVEL_CRITERIA).
     * 7. Arrivée >= today (fuseau Africa/Casablanca), départ > arrivée.
     * 8. Validation de capacité : adults >= rooms (au moins 1 adulte par chambre),
     *    adults <= maxAdults * rooms, children <= maxChildren * rooms.
     */
    public static HotelStayPricing calculateHotelStay(
            HotelRoomType roomType,
            LocalDate checkInDate,
            LocalDate checkOutDate,
            int rooms,
            int adults,
            int children,
            int maxStayNights,
            LocalDate today
    ) {
        if (roomType == null) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Le type de chambre est obligatoire");
        }
        if (!Boolean.TRUE.equals(roomType.getActive())) {
            throw new BusinessException(ErrorCode.OFFER_INACTIVE, "Le type de chambre « " + roomType.getName() + " » n'est plus actif");
        }
        if (checkInDate == null || checkOutDate == null) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA, "Les dates d'arrivée et de départ sont obligatoires");
        }
        if (today != null && checkInDate.isBefore(today)) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA,
                    "La date d'arrivée (" + checkInDate + ") ne peut pas être antérieure à aujourd'hui (" + today + ")");
        }
        if (!checkOutDate.isAfter(checkInDate)) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA,
                    "La date de départ (" + checkOutDate + ") doit être strictement postérieure à la date d'arrivée (" + checkInDate + ")");
        }

        int nights = (int) ChronoUnit.DAYS.between(checkInDate, checkOutDate);
        if (nights < 1) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA, "Le séjour doit comporter au moins 1 nuit");
        }
        if (maxStayNights > 0 && nights > maxStayNights) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA,
                    "La durée du séjour (" + nights + " nuits) dépasse le maximum autorisé de " + maxStayNights + " nuits");
        }

        if (rooms < 1) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA, "Le nombre de chambres doit être d'au moins 1");
        }
        if (adults < 1) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA, "Le nombre d'adultes doit être d'au moins 1");
        }
        if (children < 0) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA, "Le nombre d'enfants ne peut pas être négatif");
        }
        if (adults < rooms) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA,
                    "Au moins un adulte par chambre est obligatoire (chambres : " + rooms + ", adultes : " + adults + ")");
        }

        int maxAdultsPerRoom = roomType.getMaxAdults() != null ? roomType.getMaxAdults() : 2;
        int maxAllowedAdults = maxAdultsPerRoom * rooms;
        if (adults > maxAllowedAdults) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA,
                    "Le nombre d'adultes (" + adults + ") dépasse la capacité maximale de " + maxAllowedAdults + " adultes pour " + rooms + " chambre(s)");
        }

        int maxChildrenPerRoom = roomType.getMaxChildren() != null ? roomType.getMaxChildren() : 0;
        int maxAllowedChildren = maxChildrenPerRoom * rooms;
        if (children > maxAllowedChildren) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA,
                    "Le nombre d'enfants (" + children + ") dépasse la capacité maximale de " + maxAllowedChildren + " enfants pour " + rooms + " chambre(s)");
        }

        List<OfferAvailability> availabilities = roomType.getAvailabilities() != null
                ? roomType.getAvailabilities()
                : List.of();

        List<HotelNightPricing> nightList = new ArrayList<>(nights);
        BigDecimal sumPerRoom = BigDecimal.ZERO;
        OfferAvailability arrivalAvailability = null;

        for (int i = 0; i < nights; i++) {
            LocalDate night = checkInDate.plusDays(i);
            OfferAvailability match = availabilities.stream()
                    .filter(a -> coversNight(a, night))
                    .min(Comparator.comparing(OfferAvailability::getId))
                    .orElse(null);

            if (match == null) {
                throw new BusinessException(ErrorCode.AVAILABILITY_NOT_COVERED,
                        "La nuit du " + night + " n'est pas couverte par une période de disponibilité active pour « " + roomType.getName() + " »");
            }

            if (i == 0) {
                arrivalAvailability = match;
            }

            BigDecimal nightPrice = match.getCustomPricePerNight() != null
                    ? match.getCustomPricePerNight()
                    : roomType.getPricePerNight();
            if (nightPrice == null || nightPrice.compareTo(BigDecimal.ZERO) < 0) {
                nightPrice = BigDecimal.ZERO;
            }
            nightPrice = money(nightPrice);
            sumPerRoom = sumPerRoom.add(nightPrice);
            nightList.add(new HotelNightPricing(night, nightPrice, match.getId(), match.getMinStayNights()));
        }

        int minStay = (arrivalAvailability != null && arrivalAvailability.getMinStayNights() != null)
                ? arrivalAvailability.getMinStayNights()
                : 1;
        if (nights < minStay) {
            throw new BusinessException(ErrorCode.INVALID_TRAVEL_CRITERIA,
                    "La durée minimale de séjour pour la période d'arrivée est de " + minStay + " nuit(s) pour « " + roomType.getName() + " »");
        }

        BigDecimal pricePerRoom = money(sumPerRoom);
        BigDecimal totalPrice = money(pricePerRoom.multiply(BigDecimal.valueOf(rooms)));

        return new HotelStayPricing(
                roomType,
                checkInDate,
                checkOutDate,
                nights,
                rooms,
                adults,
                children,
                pricePerRoom,
                totalPrice,
                nightList
        );
    }

    /**
     * Convention frontière : nuit D couverte par une période si date(from) <= D < date(until)
     * (fuseau Africa/Casablanca).
     */
    public static boolean coversNight(OfferAvailability a, LocalDate nightDate) {
        if (a == null || a.getStartAt() == null || a.getEndAt() == null || nightDate == null) {
            return false;
        }
        LocalDate fromDate = a.getStartAt().toLocalDate();
        LocalDate untilDate = a.getEndAt().toLocalDate();
        return !nightDate.isBefore(fromDate) && nightDate.isBefore(untilDate);
    }
}
