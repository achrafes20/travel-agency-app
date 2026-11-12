package com.agence.voyage.service;

import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ErrorCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@DisplayName("Tests unitaires du calcul de tarification par nuit (BookingPricing - Étape B-3)")
class HotelBookingPricingTest {

    private Hotel hotel;
    private HotelRoomType standardRoom;
    private HotelRoomType deluxeRoom;
    private LocalDate today;

    @BeforeEach
    void setUp() {
        today = LocalDate.of(2026, 11, 15);

        hotel = new Hotel();
        hotel.setId(10L);
        hotel.setTitle("Atlas Riad Marrakech");
        hotel.setBasePrice(1000.0);

        standardRoom = new HotelRoomType();
        standardRoom.setId(101L);
        standardRoom.setHotel(hotel);
        standardRoom.setName("Chambre Standard");
        standardRoom.setMaxAdults(2);
        standardRoom.setMaxChildren(1);
        standardRoom.setTotalRooms(10);
        standardRoom.setPricePerNight(new BigDecimal("800.00"));
        standardRoom.setActive(true);

        deluxeRoom = new HotelRoomType();
        deluxeRoom.setId(102L);
        deluxeRoom.setHotel(hotel);
        deluxeRoom.setName("Suite Deluxe");
        deluxeRoom.setMaxAdults(3);
        deluxeRoom.setMaxChildren(2);
        deluxeRoom.setTotalRooms(5);
        deluxeRoom.setPricePerNight(new BigDecimal("1500.00"));
        deluxeRoom.setActive(true);

        hotel.setRoomTypes(new ArrayList<>(List.of(standardRoom, deluxeRoom)));
    }

    private OfferAvailability createPeriod(HotelRoomType room, LocalDate start, LocalDate end, BigDecimal customPrice, Integer minStay) {
        OfferAvailability a = new OfferAvailability();
        a.setId((long) (Math.random() * 10000) + 1);
        a.setRoomType(room);
        a.setStartAt(start.atTime(14, 0));
        a.setEndAt(end.atTime(12, 0));
        a.setCapacity(room.getTotalRooms());
        a.setCustomPricePerNight(customPrice);
        a.setMinStayNights(minStay != null ? minStay : 1);
        return a;
    }

    @Test
    @DisplayName("Calcul standard : 3 nuits au prix de base du type de chambre")
    void testStandardStayPricing() {
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(10), null, 1);
        standardRoom.setAvailabilities(List.of(p));

        BookingPricing.HotelStayPricing pricing = BookingPricing.calculateHotelStay(
                standardRoom, today, today.plusDays(3), 1, 2, 0, 30, today);

        assertNotNull(pricing);
        assertEquals(3, pricing.nights());
        assertEquals(1, pricing.rooms());
        assertEquals(2, pricing.adults());
        assertEquals(0, pricing.children());
        assertEquals(new BigDecimal("2400.00"), pricing.pricePerRoom());
        assertEquals(new BigDecimal("2400.00"), pricing.totalPrice());
        assertEquals(3, pricing.nightBreakdown().size());
        assertEquals(new BigDecimal("800.00"), pricing.nightBreakdown().get(0).pricePerNight());
    }

    @Test
    @DisplayName("Séjour à cheval sur 2 saisons différentes (prix standard puis haute saison)")
    void testStayAcrossTwoSeasons() {
        // Période standard du 15 au 18 : 800 MAD / nuit
        OfferAvailability p1 = createPeriod(standardRoom, today, today.plusDays(3), new BigDecimal("800.00"), 1);
        p1.setId(1L);
        // Haute saison du 18 au 25 : 1100 MAD / nuit
        OfferAvailability p2 = createPeriod(standardRoom, today.plusDays(3), today.plusDays(10), new BigDecimal("1100.00"), 1);
        p2.setId(2L);
        standardRoom.setAvailabilities(List.of(p1, p2));

        // Séjour du 16 au 20 (4 nuits : 2 nuits en p1 [16, 17] et 2 nuits en p2 [18, 19])
        BookingPricing.HotelStayPricing pricing = BookingPricing.calculateHotelStay(
                standardRoom, today.plusDays(1), today.plusDays(5), 1, 2, 0, 30, today);

        assertEquals(4, pricing.nights());
        // 800 + 800 + 1100 + 1100 = 3800 MAD
        assertEquals(new BigDecimal("3800.00"), pricing.pricePerRoom());
        assertEquals(new BigDecimal("3800.00"), pricing.totalPrice());
        assertEquals(new BigDecimal("800.00"), pricing.nightBreakdown().get(0).pricePerNight());
        assertEquals(new BigDecimal("800.00"), pricing.nightBreakdown().get(1).pricePerNight());
        assertEquals(new BigDecimal("1100.00"), pricing.nightBreakdown().get(2).pricePerNight());
        assertEquals(new BigDecimal("1100.00"), pricing.nightBreakdown().get(3).pricePerNight());
    }

    @Test
    @DisplayName("Multiplication multi-chambres : 2 chambres x 3 nuits")
    void testMultiRoomCalculation() {
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(10), new BigDecimal("950.50"), 1);
        standardRoom.setAvailabilities(List.of(p));

        BookingPricing.HotelStayPricing pricing = BookingPricing.calculateHotelStay(
                standardRoom, today, today.plusDays(3), 2, 3, 1, 30, today);

        assertEquals(3, pricing.nights());
        assertEquals(2, pricing.rooms());
        // 950.50 * 3 = 2851.50 par chambre
        assertEquals(new BigDecimal("2851.50"), pricing.pricePerRoom());
        // 2851.50 * 2 chambres = 5703.00 MAD
        assertEquals(new BigDecimal("5703.00"), pricing.totalPrice());
    }

    @Test
    @DisplayName("Nuit non couverte par le calendrier : REFUS AVAILABILITY_NOT_COVERED")
    void testUncoveredNightThrowsAvailabilityNotCovered() {
        // Période seulement pour 2 nuits (du 15 au 17)
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(2), null, 1);
        standardRoom.setAvailabilities(List.of(p));

        // Demande de 4 nuits (15 au 19)
        BusinessException ex = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today, today.plusDays(4), 1, 2, 0, 30, today));

        assertEquals(ErrorCode.AVAILABILITY_NOT_COVERED, ex.getCode());
        assertTrue(ex.getMessage().contains("pas couverte"));
    }

    @Test
    @DisplayName("Durée inférieure à min_stay_nights : REFUS INVALID_TRAVEL_CRITERIA")
    void testMinStayNightsViolationThrows() {
        // Haute saison exige minimum 3 nuits
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(10), new BigDecimal("1200.00"), 3);
        standardRoom.setAvailabilities(List.of(p));

        // Demande de 2 nuits seulement
        BusinessException ex = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today, today.plusDays(2), 1, 2, 0, 30, today));

        assertEquals(ErrorCode.INVALID_TRAVEL_CRITERIA, ex.getCode());
        assertTrue(ex.getMessage().contains("3 nuit(s)"));
    }

    @Test
    @DisplayName("Durée supérieure au plafond configurable (ex: 30 nuits) : REFUS INVALID_TRAVEL_CRITERIA")
    void testMaxStayNightsViolationThrows() {
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(40), null, 1);
        standardRoom.setAvailabilities(List.of(p));

        // Demande de 31 nuits
        BusinessException ex = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today, today.plusDays(31), 1, 2, 0, 30, today));

        assertEquals(ErrorCode.INVALID_TRAVEL_CRITERIA, ex.getCode());
        assertTrue(ex.getMessage().contains("dépasse le maximum autorisé"));
    }

    @Test
    @DisplayName("Date d'arrivée antérieure à aujourd'hui : REFUS INVALID_TRAVEL_CRITERIA")
    void testArrivalInPastThrows() {
        OfferAvailability p = createPeriod(standardRoom, today.minusDays(5), today.plusDays(5), null, 1);
        standardRoom.setAvailabilities(List.of(p));

        BusinessException ex = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today.minusDays(1), today.plusDays(2), 1, 2, 0, 30, today));

        assertEquals(ErrorCode.INVALID_TRAVEL_CRITERIA, ex.getCode());
        assertTrue(ex.getMessage().contains("antérieure à aujourd'hui"));
    }

    @Test
    @DisplayName("Date de départ égale ou antérieure à l'arrivée : REFUS INVALID_TRAVEL_CRITERIA")
    void testDepartureBeforeOrEqualArrivalThrows() {
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(5), null, 1);
        standardRoom.setAvailabilities(List.of(p));

        // Même date (0 nuit)
        BusinessException ex1 = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today, today, 1, 2, 0, 30, today));
        assertEquals(ErrorCode.INVALID_TRAVEL_CRITERIA, ex1.getCode());

        // Départ antérieur
        BusinessException ex2 = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today.plusDays(3), today.plusDays(2), 1, 2, 0, 30, today));
        assertEquals(ErrorCode.INVALID_TRAVEL_CRITERIA, ex2.getCode());
    }

    @Test
    @DisplayName("Au moins 1 adulte par chambre requis : 2 chambres avec 1 adulte -> REFUS")
    void testAtLeastOneAdultPerRoomRequirement() {
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(5), null, 1);
        standardRoom.setAvailabilities(List.of(p));

        BusinessException ex = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today, today.plusDays(2), 2, 1, 0, 30, today));

        assertEquals(ErrorCode.INVALID_TRAVEL_CRITERIA, ex.getCode());
        assertTrue(ex.getMessage().contains("Au moins un adulte par chambre"));
    }

    @Test
    @DisplayName("Dépassement de la capacité adulte : 1 chambre standard (max 2) avec 3 adultes -> REFUS")
    void testAdultCapacityExceeded() {
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(5), null, 1);
        standardRoom.setAvailabilities(List.of(p));

        BusinessException ex = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today, today.plusDays(2), 1, 3, 0, 30, today));

        assertEquals(ErrorCode.INVALID_TRAVEL_CRITERIA, ex.getCode());
        assertTrue(ex.getMessage().contains("dépasse la capacité maximale"));
    }

    @Test
    @DisplayName("Dépassement de la capacité enfants : 1 chambre standard (max 1 enfant) avec 2 enfants -> REFUS")
    void testChildCapacityExceeded() {
        OfferAvailability p = createPeriod(standardRoom, today, today.plusDays(5), null, 1);
        standardRoom.setAvailabilities(List.of(p));

        BusinessException ex = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today, today.plusDays(2), 1, 1, 2, 30, today));

        assertEquals(ErrorCode.INVALID_TRAVEL_CRITERIA, ex.getCode());
        assertTrue(ex.getMessage().contains("enfants"));
    }

    @Test
    @DisplayName("Type de chambre inactif : REFUS OFFER_INACTIVE")
    void testInactiveRoomTypeThrows() {
        standardRoom.setActive(false);

        BusinessException ex = assertThrows(BusinessException.class, () ->
                BookingPricing.calculateHotelStay(standardRoom, today, today.plusDays(2), 1, 2, 0, 30, today));

        assertEquals(ErrorCode.OFFER_INACTIVE, ex.getCode());
    }

    @Test
    @DisplayName("Synchronisation du base_price de l'hôtel avec le MIN(price_per_night) des chambres actives")
    void testHotelBasePriceSynchronization() {
        hotel.syncBasePrice();
        // Le prix min est standardRoom = 800.00 (vs deluxe 1500.00)
        assertEquals(800.0, hotel.getBasePrice());

        // Si la chambre standard est désactivée, le min actif devient deluxe (1500.00)
        standardRoom.setActive(false);
        hotel.syncBasePrice();
        assertEquals(1500.0, hotel.getBasePrice());
    }

    @Test
    @DisplayName("Non-régression des autres catégories : vols, voitures, bundles, codes promos")
    void testNonRegressionOtherCategories() {
        // Vol
        Flight flight = new Flight();
        flight.setBasePrice(1250.0);
        assertEquals(new BigDecimal("1250.00"), BookingPricing.offer(flight));

        // Voiture
        Car car = new Car();
        car.setBasePrice(450.0);
        assertEquals(new BigDecimal("450.00"), BookingPricing.offer(car));

        // Bundle (1250 + 450 = 1700, -10% = 1530.00)
        Bundle bundle = new Bundle();
        bundle.setOffers(List.of(flight, car));
        bundle.setDiscountPercentage(10.0);
        assertEquals(new BigDecimal("1530.00"), BookingPricing.bundle(bundle));

        // Code promo (-200 MAD)
        PromoCode promo = new PromoCode();
        promo.setDiscountType(DiscountType.FIXED);
        promo.setValue(new BigDecimal("200.00"));
        assertEquals(new BigDecimal("200.00"), BookingPricing.discount(promo, new BigDecimal("1530.00")));
    }
}
