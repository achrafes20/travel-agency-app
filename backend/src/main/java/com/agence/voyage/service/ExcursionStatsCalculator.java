package com.agence.voyage.service;

import com.agence.voyage.dto.stats.StatsDtos.ExcursionDeparture;
import com.agence.voyage.dto.stats.StatsDtos.ExcursionStats;
import com.agence.voyage.entity.Excursion;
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
 * Indicateurs d'un prestataire d'excursions : départs à venir, places vendues / offertes, taux de remplissage.
 * Places restantes = capacité courante du départ ; places vendues = allocations non restituées.
 */
@Component
@Transactional(readOnly = true)
public class ExcursionStatsCalculator {

    private final OfferRepository offers;
    private final BookingAllocationRepository allocations;

    public ExcursionStatsCalculator(OfferRepository offers, BookingAllocationRepository allocations) {
        this.offers = offers;
        this.allocations = allocations;
    }

    public ExcursionStats compute(Long supplierId, LocalDate from, LocalDate until, int limit) {
        LocalDateTime now = LocalDateTime.now(BookingPricing.CASABLANCA_ZONE);
        List<ExcursionDeparture> list = new ArrayList<>();
        for (var offer : offers.findBySupplierId(supplierId)) {
            if (!(org.hibernate.Hibernate.unproxy(offer) instanceof Excursion e)) continue;
            for (OfferAvailability a : e.getAvailabilities()) {
                LocalDate day = a.getStartAt().toLocalDate();
                if (day.isBefore(from) || !day.isBefore(until) || a.getEndAt().isBefore(now)) continue;
                long sold = allocations.consumed(a.getId());
                list.add(new ExcursionDeparture(e.getId(), a.getId(), e.getTitle(), a.getStartAt(), sold,
                        a.getCapacity() == null ? 0 : a.getCapacity(), Boolean.TRUE.equals(e.getActive()),
                        e.getMinParticipants() != null && sold < e.getMinParticipants() && day.isBefore(LocalDate.now(BookingPricing.CASABLANCA_ZONE).plusDays(7))));
            }
        }
        list.sort(Comparator.comparing(ExcursionDeparture::startAt));
        long sold = list.stream().mapToLong(ExcursionDeparture::sold).sum();
        long offered = list.stream().mapToLong(d -> d.sold() + d.remaining()).sum();
        BigDecimal fill = offered == 0 ? BigDecimal.ZERO : BigDecimal.valueOf(sold * 100).divide(BigDecimal.valueOf(offered), 1, RoundingMode.HALF_UP);
        LocalDate today = LocalDate.now(BookingPricing.CASABLANCA_ZONE);
        long participants7 = list.stream().filter(d -> d.startAt().toLocalDate().isBefore(today.plusDays(7))).mapToLong(ExcursionDeparture::sold).sum();
        int departuresToday = (int) list.stream().filter(d -> d.startAt().toLocalDate().equals(today)).count();
        return new ExcursionStats(list.size(), departuresToday, sold, offered, fill, participants7, list.stream().limit(limit).toList());
    }
}
