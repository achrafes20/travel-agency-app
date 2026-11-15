package com.agence.voyage.service;

import com.agence.voyage.dto.stats.StatsDtos.Arrival;
import com.agence.voyage.dto.stats.StatsDtos.HotelStats;
import com.agence.voyage.entity.BookingItem;
import com.agence.voyage.entity.BookingStatus;
import com.agence.voyage.entity.Hotel;
import com.agence.voyage.entity.HotelRoomType;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.repository.BookingItemRepository;
import com.agence.voyage.repository.OfferRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;

/**
 * Indicateurs hôteliers d'un fournisseur.
 * Taux d'occupation = nuitées-chambres vendues / nuitées-chambres ouvertes à la vente sur la période
 * (capacité de la période couvrant chaque nuit, types de chambre actifs).
 */
@Component
@Transactional(readOnly = true)
public class HotelStatsCalculator {

    private final BookingItemRepository items;
    private final OfferRepository offers;

    public HotelStatsCalculator(BookingItemRepository items, OfferRepository offers) {
        this.items = items;
        this.offers = offers;
    }

    public HotelStats compute(Long supplierId, LocalDate from, LocalDate until, LocalDate today) {
        List<BookingItem> stays = items.findSupplierHotelStays(supplierId, from, until);
        java.util.Map<LocalDate, long[]> perNight = new java.util.TreeMap<>(); // [vendues, ouvertes]
        for (LocalDate night = from; night.isBefore(until); night = night.plusDays(1)) perNight.put(night, new long[2]);
        long sold = 0;
        BigDecimal revenue = BigDecimal.ZERO;
        for (BookingItem bi : stays) {
            int rooms = bi.getRooms() != null ? bi.getRooms() : 1;
            long totalNights = Math.max(1, java.time.temporal.ChronoUnit.DAYS.between(bi.getCheckInDate(), bi.getCheckOutDate()));
            BigDecimal perNightRevenue = bi.getLineTotal() == null ? BigDecimal.ZERO
                    : bi.getLineTotal().divide(BigDecimal.valueOf(totalNights), 6, RoundingMode.HALF_UP);
            for (LocalDate night = bi.getCheckInDate(); night.isBefore(bi.getCheckOutDate()); night = night.plusDays(1)) {
                long[] slot = perNight.get(night);
                if (slot == null) continue;
                slot[0] += rooms;
                sold += rooms;
                revenue = revenue.add(perNightRevenue);
            }
        }
        long available = 0;
        for (var offer : offers.findBySupplierId(supplierId)) {
            if (!(org.hibernate.Hibernate.unproxy(offer) instanceof Hotel hotel) || !Boolean.TRUE.equals(hotel.getActive())) continue;
            for (HotelRoomType rt : hotel.getRoomTypes()) {
                if (!Boolean.TRUE.equals(rt.getActive())) continue;
                for (LocalDate night = from; night.isBefore(until); night = night.plusDays(1)) {
                    LocalDate n = night;
                    int open = rt.getAvailabilities().stream().filter(a -> BookingPricing.coversNight(a, n))
                            .map(OfferAvailability::getCapacity).filter(java.util.Objects::nonNull).findFirst().orElse(0);
                    available += open;
                    perNight.get(night)[1] += open;
                }
            }
        }
        BigDecimal adr = sold == 0 ? BigDecimal.ZERO : revenue.divide(BigDecimal.valueOf(sold), 2, RoundingMode.HALF_UP);
        BigDecimal revPar = available == 0 ? BigDecimal.ZERO : revenue.divide(BigDecimal.valueOf(available), 2, RoundingMode.HALF_UP);
        List<com.agence.voyage.dto.stats.StatsDtos.NightOccupancy> series = perNight.entrySet().stream()
                .map(e -> new com.agence.voyage.dto.stats.StatsDtos.NightOccupancy(e.getKey(), e.getValue()[0], e.getValue()[1])).toList();
        BigDecimal rate = available == 0 ? BigDecimal.ZERO
                : BigDecimal.valueOf(sold * 100).divide(BigDecimal.valueOf(available), 1, RoundingMode.HALF_UP).min(BigDecimal.valueOf(100));

        List<BookingItem> upcoming = items.findSupplierHotelStays(supplierId, today, today.plusDays(8)).stream()
                .filter(bi -> !bi.getCheckInDate().isBefore(today) && bi.getCheckInDate().isBefore(today.plusDays(8)))
                .filter(bi -> bi.getBooking().getStatus() != BookingStatus.COMPLETED)
                .toList();
        List<Arrival> arrivals = upcoming.stream().limit(6).map(bi -> new Arrival(
                bi.getBooking().getId(), bi.getBooking().getReference(), bi.getBooking().getClient().getFullName(),
                bi.getOffer() != null ? bi.getOffer().getTitle() : null,
                bi.getHotelRoomType() != null ? bi.getHotelRoomType().getName() : null,
                bi.getCheckInDate(), bi.getCheckOutDate(),
                bi.getNights() != null ? bi.getNights() : (int) java.time.temporal.ChronoUnit.DAYS.between(bi.getCheckInDate(), bi.getCheckOutDate()),
                bi.getRooms() != null ? bi.getRooms() : 1, bi.getBooking().getStatus().name())).toList();
        long arrivalsWeek = upcoming.stream().filter(bi -> bi.getCheckInDate().isBefore(today.plusDays(7))).count();
        return new HotelStats(rate, sold, available, arrivalsWeek, arrivals, adr, revPar, series);
    }
}
