package com.agence.voyage.service;

import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.entity.Hotel;
import com.agence.voyage.entity.HotelRoomType;
import com.agence.voyage.entity.MealPlan;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ErrorCode;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

/**
 * Règles d'inventaire hôtelier partagées par l'assistant fournisseur (OfferService) et l'API des types
 * de chambre (HotelRoomTypeService) : validation des chambres et des périodes, synchronisation sans
 * perte des réservations existantes.
 *
 * Modèle : chaque période appartient à un type de chambre ET à l'établissement (colonne offer_id).
 * Une période couvre les nuits [date(début), date(fin)[ ; deux périodes d'un même type de chambre ne
 * peuvent pas couvrir la même nuit.
 */
public final class HotelInventoryRules {

    public static final int MAX_ROOMS_PER_TYPE = 500;
    public static final int MAX_GUESTS_PER_ROOM = 20;
    public static final int MAX_MIN_STAY = 60;

    private HotelInventoryRules() {}

    /* ------------------------------------------------------------------ chambres */

    public static void validateRoomType(OfferRequest.RoomTypeInput in, String label) {
        if (in.getName() == null || in.getName().isBlank()) {
            throw new BusinessException("Le nom du type de chambre " + label + " est obligatoire");
        }
        String name = "« " + in.getName().trim() + " »";
        if (in.getPricePerNight() == null || in.getPricePerNight().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("Le prix par nuit de " + name + " doit être supérieur à 0");
        }
        if (in.getTotalRooms() == null || in.getTotalRooms() < 1 || in.getTotalRooms() > MAX_ROOMS_PER_TYPE) {
            throw new BusinessException("Le nombre de chambres de " + name + " doit être compris entre 1 et " + MAX_ROOMS_PER_TYPE);
        }
        if (in.getMaxAdults() == null || in.getMaxAdults() < 1 || in.getMaxAdults() > MAX_GUESTS_PER_ROOM) {
            throw new BusinessException("La capacité adultes de " + name + " doit être comprise entre 1 et " + MAX_GUESTS_PER_ROOM);
        }
        if (in.getMaxChildren() == null || in.getMaxChildren() < 0 || in.getMaxChildren() > MAX_GUESTS_PER_ROOM) {
            throw new BusinessException("La capacité enfants de " + name + " doit être comprise entre 0 et " + MAX_GUESTS_PER_ROOM);
        }
        if (in.getRoomSizeSqm() != null && (in.getRoomSizeSqm() < 5 || in.getRoomSizeSqm() > 2000)) {
            throw new BusinessException("La superficie de " + name + " doit être comprise entre 5 et 2000 m²");
        }
    }

    public static void applyRoomFields(HotelRoomType target, OfferRequest.RoomTypeInput in) {
        target.setName(in.getName().trim());
        target.setDescription(blankToNull(in.getDescription()));
        target.setPricePerNight(in.getPricePerNight());
        target.setTotalRooms(in.getTotalRooms());
        target.setMaxAdults(in.getMaxAdults());
        target.setMaxChildren(in.getMaxChildren());
        target.setMealPlan(in.getMealPlan() != null ? in.getMealPlan() : MealPlan.ROOM_ONLY);
        target.setRoomSizeSqm(in.getRoomSizeSqm());
        target.setBedType(blankToNull(in.getBedType()));
        target.setActive(in.getActive() == null || in.getActive());
        if (in.getAmenities() != null) target.setAmenities(new HashSet<>(in.getAmenities()));
        if (in.getImages() != null) {
            target.setImages(in.getImages().stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty()).limit(5).toList());
        }
    }

    /** Une chambre retirée est supprimée, ou seulement désactivée si une réservation la référence. */
    public static void removeRoomType(Hotel hotel, HotelRoomType roomType, HotelOccupancy occupancy) {
        boolean referenced = occupancy != null && occupancy.isReferenced(roomType);
        boolean booked = occupancy != null && roomType.getAvailabilities().stream().anyMatch(occupancy::hasActiveStays);
        if (booked || referenced) {
            roomType.setActive(false);
            return;
        }
        hotel.getAvailabilities().removeAll(roomType.getAvailabilities());
        roomType.getAvailabilities().clear();
        hotel.getRoomTypes().remove(roomType);
    }

    /* ------------------------------------------------------------------ périodes */

    /** Valide une période d'un type de chambre (hors chevauchement, vérifié par {@link #checkNoOverlap}). */
    public static void validatePeriod(HotelRoomType roomType, OfferRequest.AvailabilityInput in) {
        String room = "« " + roomType.getName() + " »";
        if (in.getStartAt() == null || in.getEndAt() == null) {
            throw new BusinessException("Les dates de début et de fin d'une période de " + room + " sont obligatoires");
        }
        if (!in.getEndAt().toLocalDate().isAfter(in.getStartAt().toLocalDate())) {
            throw new BusinessException("Une période de " + room + " doit couvrir au moins une nuit (fin après le début)");
        }
        int capacity = in.getCapacity() != null ? in.getCapacity() : roomType.getTotalRooms();
        // Une période terminée relève de l'historique : seule sa cohérence de base est vérifiée.
        boolean past = !in.getEndAt().toLocalDate().isAfter(LocalDate.now(BookingPricing.CASABLANCA_ZONE));
        if (capacity < 1 || (!past && capacity > roomType.getTotalRooms())) {
            throw new BusinessException("La capacité d'une période de " + room + " doit être comprise entre 1 et "
                    + roomType.getTotalRooms() + " (nombre de chambres)");
        }
        if (in.getCustomPricePerNight() != null && in.getCustomPricePerNight().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("Le prix de saison d'une période de " + room + " doit être supérieur à 0 (laisser vide pour le prix standard)");
        }
        if (in.getMinStayNights() != null && (in.getMinStayNights() < 1 || in.getMinStayNights() > MAX_MIN_STAY)) {
            throw new BusinessException("Le séjour minimum d'une période de " + room + " doit être compris entre 1 et " + MAX_MIN_STAY + " nuits");
        }
    }

    /** Deux périodes d'un même type de chambre ne peuvent pas couvrir la même nuit. */
    public static void checkNoOverlap(HotelRoomType roomType, List<OfferAvailability> periods) {
        List<OfferAvailability> sorted = new ArrayList<>(periods);
        sorted.sort(Comparator.comparing(OfferAvailability::getStartAt));
        for (int i = 1; i < sorted.size(); i++) {
            LocalDate previousEnd = sorted.get(i - 1).getEndAt().toLocalDate();
            LocalDate start = sorted.get(i).getStartAt().toLocalDate();
            if (start.isBefore(previousEnd)) {
                throw new BusinessException(ErrorCode.AVAILABILITY_OVERLAP,
                        "Les périodes de « " + roomType.getName() + " » se chevauchent (" + sorted.get(i - 1).getStartAt().toLocalDate()
                                + " → " + previousEnd + " et " + start + " → " + sorted.get(i).getEndAt().toLocalDate() + ")");
            }
        }
    }

    /** Une période déjà réservée ne peut être ni supprimée ni réduite sous le nombre de chambres occupées. */
    public static void checkPeriodChange(OfferAvailability existing, LocalDate newStart, LocalDate newEnd, int newCapacity, HotelOccupancy occupancy) {
        if (occupancy == null) return;
        int booked = occupancy.maxBooked(existing);
        if (booked == 0) return;
        String room = existing.getRoomType() != null ? "« " + existing.getRoomType().getName() + " »" : "";
        if (newStart == null) {
            throw new BusinessException("La période du " + existing.getStartAt().toLocalDate() + " au " + existing.getEndAt().toLocalDate()
                    + " de " + room + " contient des réservations : elle ne peut pas être supprimée");
        }
        if (newStart.isAfter(existing.getStartAt().toLocalDate()) || newEnd.isBefore(existing.getEndAt().toLocalDate())) {
            int bookedOutside = Math.max(
                    occupancy.maxBooked(existing.getRoomType(), existing.getStartAt().toLocalDate(), newStart.isAfter(existing.getStartAt().toLocalDate()) ? newStart : existing.getStartAt().toLocalDate()),
                    occupancy.maxBooked(existing.getRoomType(), newEnd.isBefore(existing.getEndAt().toLocalDate()) ? newEnd : existing.getEndAt().toLocalDate(), existing.getEndAt().toLocalDate()));
            if (bookedOutside > 0) {
                throw new BusinessException("La période de " + room + " ne peut pas être raccourcie : des nuits retirées sont déjà réservées");
            }
        }
        if (newCapacity < booked) {
            throw new BusinessException("La capacité de " + room + " ne peut pas descendre sous " + booked
                    + " : " + booked + " chambre(s) sont déjà réservées sur cette période");
        }
    }

    /**
     * Synchronise les périodes d'un type de chambre avec celles envoyées par le fournisseur :
     * mise à jour (par identifiant, ou à défaut par mêmes dates), ajout, suppression — sans jamais
     * toucher une nuit réservée. Chaque période reste aussi rattachée à l'établissement.
     */
    public static void syncPeriods(Hotel hotel, HotelRoomType roomType, List<OfferRequest.AvailabilityInput> inputs, HotelOccupancy occupancy) {
        List<OfferAvailability> current = new ArrayList<>(roomType.getAvailabilities());
        List<OfferAvailability> next = new ArrayList<>();
        Set<OfferAvailability> matched = new HashSet<>();
        for (OfferRequest.AvailabilityInput in : inputs) {
            validatePeriod(roomType, in);
            int capacity = in.getCapacity() != null ? in.getCapacity() : roomType.getTotalRooms();
            OfferAvailability existing = current.stream()
                    .filter(a -> !matched.contains(a))
                    .filter(a -> in.getId() != null ? in.getId().equals(a.getId())
                            : a.getStartAt().toLocalDate().equals(in.getStartAt().toLocalDate()) && a.getEndAt().toLocalDate().equals(in.getEndAt().toLocalDate()))
                    .findFirst().orElse(null);
            if (in.getId() != null && existing == null) {
                throw new BusinessException("Période inconnue pour « " + roomType.getName() + " » : id=" + in.getId());
            }
            if (existing != null) {
                checkPeriodChange(existing, in.getStartAt().toLocalDate(), in.getEndAt().toLocalDate(), capacity, occupancy);
                matched.add(existing);
                existing.setStartAt(in.getStartAt());
                existing.setEndAt(in.getEndAt());
                existing.setCapacity(capacity);
                existing.setCustomPricePerNight(in.getCustomPricePerNight());
                existing.setMinStayNights(in.getMinStayNights() != null ? in.getMinStayNights() : 1);
                next.add(existing);
            } else {
                next.add(new OfferAvailability(roomType, in.getStartAt(), in.getEndAt(), capacity,
                        in.getCustomPricePerNight(), in.getMinStayNights() != null ? in.getMinStayNights() : 1));
            }
        }
        checkNoOverlap(roomType, next);
        for (OfferAvailability old : current) {
            if (!matched.contains(old)) {
                checkPeriodChange(old, null, null, 0, occupancy);
                roomType.getAvailabilities().remove(old);
                hotel.getAvailabilities().remove(old);
            }
        }
        for (OfferAvailability period : next) {
            if (!roomType.getAvailabilities().contains(period)) roomType.getAvailabilities().add(period);
            if (!hotel.getAvailabilities().contains(period)) hotel.getAvailabilities().add(period);
        }
    }

    /** Baisse du nombre de chambres : les capacités des périodes sont ramenées au nouveau total, sans passer sous l'occupation. */
    public static void applyTotalRooms(HotelRoomType roomType, int totalRooms, HotelOccupancy occupancy) {
        LocalDate today = LocalDate.now(BookingPricing.CASABLANCA_ZONE);
        for (OfferAvailability period : roomType.getAvailabilities()) {
            if (!period.getEndAt().toLocalDate().isAfter(today)) continue; // historique inchangé
            if (period.getCapacity() != null && period.getCapacity() > totalRooms) {
                checkPeriodChange(period, period.getStartAt().toLocalDate(), period.getEndAt().toLocalDate(), totalRooms, occupancy);
                period.setCapacity(totalRooms);
            }
        }
        roomType.setTotalRooms(totalRooms);
    }

    /** Stock de l'établissement = chambres des types actifs (indicatif, utilisé par les listes). */
    public static int totalRooms(Hotel hotel) {
        return hotel.getRoomTypes().stream()
                .filter(rt -> Boolean.TRUE.equals(rt.getActive()))
                .mapToInt(rt -> rt.getTotalRooms() != null ? rt.getTotalRooms() : 0)
                .sum();
    }

    /* ------------------------------------------------------------------ divers */

    /** Heure « HH:mm » (ou « HH:mm:ss ») ; message clair au lieu d'une erreur 500. */
    public static LocalTime parseTime(String value, String label) {
        if (value == null || value.isBlank()) return null;
        String v = value.trim();
        try {
            return LocalTime.parse(v.length() == 5 ? v + ":00" : v);
        } catch (DateTimeParseException e) {
            throw new BusinessException(label + " invalide : « " + v + " » (format attendu HH:mm, par exemple 14:00)");
        }
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
