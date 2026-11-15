package com.agence.voyage.service;

import com.agence.voyage.entity.BookingItem;
import com.agence.voyage.entity.HotelRoomType;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.repository.BookingItemRepository;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;

/**
 * Occupation des hôtels, nuit par nuit.
 *
 * Les réservations d'hôtel ne décrémentent pas la capacité des périodes : une nuit D est occupée par
 * toute réservation active (en attente ou confirmée) telle que checkIn <= D < checkOut. Les chambres
 * libres d'une nuit valent donc « capacité de la période couvrant D − chambres réservées ce soir-là ».
 * Cette classe est la seule source de vérité pour la recherche, le devis et la gestion des périodes.
 */
@Component
public class HotelOccupancy {

    private final BookingItemRepository items;

    public HotelOccupancy(BookingItemRepository items) {
        this.items = items;
    }

    /** Chambres réservées pour la nuit {@code night}, parmi les séjours fournis. */
    static int bookedOn(List<BookingItem> stays, LocalDate night) {
        return stays.stream()
                .filter(bi -> bi.getCheckInDate() != null && bi.getCheckOutDate() != null)
                .filter(bi -> !bi.getCheckInDate().isAfter(night) && bi.getCheckOutDate().isAfter(night))
                .mapToInt(bi -> bi.getRooms() != null ? bi.getRooms() : 1)
                .sum();
    }

    /** Séjours actifs d'un type de chambre chevauchant [from, to[. */
    public List<BookingItem> activeStays(Long roomTypeId, LocalDate from, LocalDate to) {
        return items.findActiveStays(roomTypeId, from, to);
    }

    /** Nombre maximal de chambres réservées sur une même nuit de [from, to[. */
    public int maxBooked(HotelRoomType roomType, LocalDate from, LocalDate to) {
        if (roomType == null || roomType.getId() == null || from == null || to == null || !to.isAfter(from)) return 0;
        List<BookingItem> stays = items.findActiveStays(roomType.getId(), from, to);
        int max = 0;
        for (LocalDate night = from; night.isBefore(to); night = night.plusDays(1)) {
            max = Math.max(max, bookedOn(stays, night));
        }
        return max;
    }

    /** Nombre maximal de chambres réservées sur une nuit couverte par la période. */
    public int maxBooked(OfferAvailability period) {
        if (period == null || period.getRoomType() == null) return 0;
        return maxBooked(period.getRoomType(), period.getStartAt().toLocalDate(), period.getEndAt().toLocalDate());
    }

    /** Vrai si une réservation active occupe au moins une nuit de la période. */
    public boolean hasActiveStays(OfferAvailability period) {
        return maxBooked(period) > 0;
    }

    /** Vrai si le type de chambre est référencé par une réservation (y compris annulée ou terminée). */
    public boolean isReferenced(HotelRoomType roomType) {
        return roomType != null && roomType.getId() != null && items.existsByHotelRoomTypeId(roomType.getId());
    }

    /**
     * Chambres libres sur tout le séjour [checkIn, checkOut[ : minimum, nuit par nuit, de
     * « capacité de la période − chambres réservées ». 0 si une nuit n'est couverte par aucune période.
     */
    public int availableRooms(HotelRoomType roomType, LocalDate checkIn, LocalDate checkOut) {
        if (roomType == null || checkIn == null || checkOut == null || !checkOut.isAfter(checkIn)) return 0;
        List<OfferAvailability> periods = roomType.getAvailabilities() != null ? roomType.getAvailabilities() : List.of();
        List<BookingItem> stays = roomType.getId() == null ? List.of() : items.findActiveStays(roomType.getId(), checkIn, checkOut);
        int min = Integer.MAX_VALUE;
        for (LocalDate night = checkIn; night.isBefore(checkOut); night = night.plusDays(1)) {
            LocalDate current = night;
            OfferAvailability period = periods.stream()
                    .filter(a -> BookingPricing.coversNight(a, current))
                    .findFirst().orElse(null);
            if (period == null || period.getCapacity() == null) return 0;
            min = Math.min(min, period.getCapacity() - bookedOn(stays, night));
        }
        return Math.max(0, min == Integer.MAX_VALUE ? 0 : min);
    }

    /** Vrai s'il reste au moins {@code rooms} chambre(s) une nuit future (recherche sans dates). */
    public boolean hasFutureAvailability(HotelRoomType roomType, int rooms, LocalDate today) {
        List<OfferAvailability> periods = roomType.getAvailabilities() != null ? roomType.getAvailabilities() : List.of();
        for (OfferAvailability period : periods) {
            LocalDate end = period.getEndAt().toLocalDate();
            if (!end.isAfter(today) || period.getCapacity() == null || period.getCapacity() < rooms) continue;
            LocalDate start = period.getStartAt().toLocalDate().isBefore(today) ? today : period.getStartAt().toLocalDate();
            List<BookingItem> stays = roomType.getId() == null ? List.of() : items.findActiveStays(roomType.getId(), start, end);
            for (LocalDate night = start; night.isBefore(end); night = night.plusDays(1)) {
                if (period.getCapacity() - bookedOn(stays, night) >= rooms) return true;
            }
        }
        return false;
    }
}
