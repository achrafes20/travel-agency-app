package com.agence.voyage.service;

import com.agence.voyage.entity.Hotel;
import com.agence.voyage.entity.HotelRoomType;
import com.agence.voyage.entity.OfferAvailability;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Tests de la frontière de périodes de disponibilité (Point 3 : date(from) <= D < date(until))")
class HotelPeriodBoundaryTest {

    private HotelRoomType roomType;
    private OfferAvailability standardPeriod;
    private OfferAvailability highSeasonPeriod;

    // Bascule le 15 mai 2027
    private final LocalDate startStandard = LocalDate.of(2026, 11, 15);
    private final LocalDate boundaryDate = LocalDate.of(2027, 5, 15);
    private final LocalDate endHighSeason = LocalDate.of(2027, 11, 15);

    @BeforeEach
    void setUp() {
        Hotel hotel = new Hotel();
        hotel.setTitle("Atlas Boundary Hotel");

        roomType = new HotelRoomType();
        roomType.setName("Chambre Test");
        roomType.setTotalRooms(10);
        roomType.setPricePerNight(new BigDecimal("800.00"));
        roomType.setActive(true);
        roomType.setHotel(hotel);

        // Période standard : du 15-11-2026 14:00 au 15-05-2027 12:00 (prix 800, minStay 1)
        standardPeriod = new OfferAvailability(
                roomType,
                startStandard.atTime(14, 0),
                boundaryDate.atTime(12, 0),
                10,
                new BigDecimal("800.00"),
                1
        );
        standardPeriod.setId(1L);

        // Période haute saison : du 15-05-2027 14:00 au 15-11-2027 12:00 (prix 1000, minStay 2)
        highSeasonPeriod = new OfferAvailability(
                roomType,
                boundaryDate.atTime(14, 0),
                endHighSeason.atTime(12, 0),
                10,
                new BigDecimal("1000.00"),
                2
        );
        highSeasonPeriod.setId(2L);

        roomType.setAvailabilities(List.of(standardPeriod, highSeasonPeriod));
    }

    @Test
    @DisplayName("Règle de couverture exacte : date(from) <= D < date(until)")
    void testCoversNightDefinition() {
        // Nuit d'ouverture standard (15 nov 2026) : couverte par standard
        assertTrue(BookingPricing.coversNight(standardPeriod, startStandard));
        assertFalse(BookingPricing.coversNight(highSeasonPeriod, startStandard));

        // Nuit précédant la bascule (14 mai 2027) : couverte par standard
        LocalDate nightBefore = boundaryDate.minusDays(1);
        assertTrue(BookingPricing.coversNight(standardPeriod, nightBefore));
        assertFalse(BookingPricing.coversNight(highSeasonPeriod, nightBefore));

        // Nuit de bascule (15 mai 2027) : couverte par haute saison, NON par standard
        assertTrue(BookingPricing.coversNight(highSeasonPeriod, boundaryDate));
        assertFalse(BookingPricing.coversNight(standardPeriod, boundaryDate));

        // Nuit de fermeture haute saison (14 nov 2027) : couverte par haute saison
        LocalDate lastNight = endHighSeason.minusDays(1);
        assertTrue(BookingPricing.coversNight(highSeasonPeriod, lastNight));

        // Nuit de fin haute saison (15 nov 2027) : non couverte car départ
        assertFalse(BookingPricing.coversNight(highSeasonPeriod, endHighSeason));
    }

    @Test
    @DisplayName("Nuit de bascule jamais orpheline : exactement 1 période couvre la date frontière")
    void testBoundaryNightNeverOrphanedNorDoubleCounted() {
        long coveringCount = roomType.getAvailabilities().stream()
                .filter(a -> BookingPricing.coversNight(a, boundaryDate))
                .count();

        assertEquals(1, coveringCount, "La nuit de bascule doit être couverte par exactement une période");

        OfferAvailability covering = roomType.getAvailabilities().stream()
                .filter(a -> BookingPricing.coversNight(a, boundaryDate))
                .findFirst().orElseThrow();

        assertEquals(2L, covering.getId(), "La nuit de bascule doit appartenir à la nouvelle période (haute saison)");
    }

    @Test
    @DisplayName("Séjour à cheval sur la bascule : 4 nuits (2 nuits standard + 2 nuits haute saison)")
    void testStaySpanningAcrossBoundary() {
        LocalDate checkIn = boundaryDate.minusDays(2);  // 13 mai 2027
        LocalDate checkOut = boundaryDate.plusDays(2); // 17 mai 2027
        // 4 nuits :
        // 13 mai (standard 800)
        // 14 mai (standard 800)
        // 15 mai (haute saison 1000)
        // 16 mai (haute saison 1000)

        BookingPricing.HotelStayPricing stay = BookingPricing.calculateHotelStay(
                roomType, checkIn, checkOut, 1, 2, 0, 30, null
        );

        assertEquals(4, stay.nights());
        // 800 + 800 + 1000 + 1000 = 3600 MAD
        assertEquals(new BigDecimal("3600.00"), stay.totalPrice());
        assertEquals(4, stay.nightBreakdown().size());

        assertEquals(1L, stay.nightBreakdown().get(0).availabilityId());
        assertEquals(new BigDecimal("800.00"), stay.nightBreakdown().get(0).pricePerNight());

        assertEquals(1L, stay.nightBreakdown().get(1).availabilityId());
        assertEquals(new BigDecimal("800.00"), stay.nightBreakdown().get(1).pricePerNight());

        assertEquals(2L, stay.nightBreakdown().get(2).availabilityId());
        assertEquals(new BigDecimal("1000.00"), stay.nightBreakdown().get(2).pricePerNight());

        assertEquals(2L, stay.nightBreakdown().get(3).availabilityId());
        assertEquals(new BigDecimal("1000.00"), stay.nightBreakdown().get(3).pricePerNight());
    }
}

