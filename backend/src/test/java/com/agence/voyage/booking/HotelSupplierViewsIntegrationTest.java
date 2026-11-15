package com.agence.voyage.booking;

import com.agence.voyage.dto.BookingResponse;
import com.agence.voyage.dto.BookingSummaryResponse;
import com.agence.voyage.dto.CartItemRequest;
import com.agence.voyage.dto.CreateBookingRequest;
import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.dto.stats.StatsDtos;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ForbiddenException;
import com.agence.voyage.repository.CityRepository;
import com.agence.voyage.repository.UserRepository;
import com.agence.voyage.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Vues de l'espace hôtelier : planning d'occupation, indicateurs du tableau de bord,
 * réservations reçues (séjour, filtres d'arrivée et de chambre, contact du client).
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("Espace hôtelier : planning d'occupation, indicateurs et réservations reçues")
class HotelSupplierViewsIntegrationTest {

    @Autowired private OfferService offerService;
    @Autowired private HotelRoomTypeService roomTypeService;
    @Autowired private CartService cartService;
    @Autowired private BookingService bookingService;
    @Autowired private StatsService statsService;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;

    private User supplier;
    private User otherSupplier;
    private User client;
    private City city;
    private LocalDate today;
    private LocalDate d0;

    @BeforeEach
    void setUp() {
        String key = UUID.randomUUID().toString().substring(0, 8);
        supplier = new User("Hôtelier " + key, "hot-" + key + "@atlas.test", "x", Role.SUPPLIER);
        supplier.setSupplierCategory(OfferType.HOTEL);
        supplier = userRepository.save(supplier);
        otherSupplier = userRepository.save(new User("Autre " + key, "autre-" + key + "@atlas.test", "x", Role.SUPPLIER));
        client = userRepository.save(new User("Client " + key, "cli-" + key + "@atlas.test", "x", Role.CLIENT));
        city = cityRepository.findByNameIgnoreCase("Essaouira").orElseGet(() -> cityRepository.save(new City("Essaouira", 31.51, -9.77)));
        today = LocalDate.now(BookingPricing.CASABLANCA_ZONE);
        d0 = today.plusDays(2);
    }

    private Hotel hotelWithRoom(int totalRooms, LocalDate from, LocalDate to) {
        OfferRequest.AvailabilityInput p = new OfferRequest.AvailabilityInput();
        p.setStartAt(from.atStartOfDay());
        p.setEndAt(to.atStartOfDay());
        p.setCapacity(totalRooms);
        p.setMinStayNights(1);
        OfferRequest.RoomTypeInput r = new OfferRequest.RoomTypeInput();
        r.setName("Double Patio");
        r.setPricePerNight(BigDecimal.valueOf(700));
        r.setTotalRooms(totalRooms);
        r.setMaxAdults(2);
        r.setMaxChildren(1);
        r.setMealPlan(MealPlan.BREAKFAST_INCLUDED);
        r.setAvailabilities(new ArrayList<>(List.of(p)));
        OfferRequest o = new OfferRequest();
        o.setType(OfferType.HOTEL);
        o.setTitle("Riad planning " + UUID.randomUUID().toString().substring(0, 6));
        o.setBasePrice(1.0);
        o.setStars(4);
        o.setCityId(city.getId());
        o.setSupplierId(supplier.getId());
        o.setActive(true);
        o.setAllowsPayOnArrival(true);
        o.setCheckInTime("14:00");
        o.setCheckOutTime("12:00");
        o.setRoomTypes(new ArrayList<>(List.of(r)));
        return (Hotel) offerService.create(o);
    }

    private BookingResponse book(Hotel h, HotelRoomType rt, LocalDate in, LocalDate out, int rooms) {
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(h.getId());
        req.setRoomTypeId(rt.getId());
        req.setCheckInDate(in);
        req.setCheckOutDate(out);
        req.setRooms(rooms);
        req.setQuantity(rooms);
        cartService.addItem(client.getId(), req);
        return bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212611223344", "Arrivée tardive"));
    }

    @Test
    @DisplayName("Planning : chambres ouvertes et réservées par nuit, nuits fermées, accès réservé au propriétaire")
    void occupancyGridShowsOpenAndBookedRoomsPerNight() {
        Hotel h = hotelWithRoom(3, d0, d0.plusDays(10));
        HotelRoomType rt = h.getRoomTypes().get(0);
        book(h, rt, d0.plusDays(1), d0.plusDays(3), 2);

        HotelRoomTypeService.OccupancyGrid grid = roomTypeService.occupancy(h.getId(), d0.minusDays(1), d0.plusDays(4), supplier.getId());
        assertEquals(5, grid.nights().size());
        List<HotelRoomTypeService.OccupancyNight> nights = grid.rows().get(0).nights();
        assertNull(nights.get(0).capacity(), "Veille de la période : fermée à la vente");
        assertEquals(3, nights.get(1).capacity());
        assertEquals(0, nights.get(1).booked());
        assertEquals(2, nights.get(2).booked(), "Première nuit du séjour");
        assertEquals(2, nights.get(3).booked(), "Deuxième nuit du séjour");
        assertEquals(0, nights.get(4).booked(), "Le jour du départ n'est pas une nuit occupée");
        assertEquals(0, BigDecimal.valueOf(700).compareTo(nights.get(1).price()));

        assertThrows(ForbiddenException.class, () -> roomTypeService.occupancy(h.getId(), d0, d0.plusDays(3), otherSupplier.getId()));
        assertThrows(BusinessException.class, () -> roomTypeService.occupancy(h.getId(), d0, d0.plusDays(90), supplier.getId()), "62 nuits au maximum");
    }

    @Test
    @DisplayName("Tableau de bord : occupation des 30 prochains jours, nuitées vendues et arrivées de la semaine")
    void supplierDashboardExposesHotelIndicators() {
        Hotel h = hotelWithRoom(2, today, today.plusDays(40));
        HotelRoomType rt = h.getRoomTypes().get(0);
        book(h, rt, d0, d0.plusDays(3), 2);

        StatsDtos.HotelStats stats = statsService.supplier(supplier.getId(), "30d").hotel();
        assertNotNull(stats, "Bloc hôtelier présent pour un fournisseur HOTEL");
        assertEquals(6, stats.roomNightsSold(), "3 nuits × 2 chambres");
        assertEquals(60, stats.roomNightsAvailable(), "30 nuits × 2 chambres ouvertes");
        assertEquals(0, new BigDecimal("10.0").compareTo(stats.occupancyRate()));
        assertEquals(1, stats.arrivalsNext7Days());
        assertEquals(d0, stats.upcomingArrivals().get(0).checkInDate());

        assertNull(statsService.supplier(otherSupplier.getId(), "30d").hotel(), "Pas de bloc hôtelier pour une autre spécialité");
    }

    @Test
    @DisplayName("Réservations reçues : séjour résumé, filtres d'arrivée et de chambre, téléphone et note du client")
    void receivedBookingsExposeStayAndFilters() {
        Hotel h = hotelWithRoom(3, d0, d0.plusDays(20));
        HotelRoomType rt = h.getRoomTypes().get(0);
        BookingResponse created = book(h, rt, d0.plusDays(5), d0.plusDays(7), 1);

        List<BookingSummaryResponse> hits = bookingService.list(supplier.getId(), "supplier",
                new BookingService.Filters(null, null, null, null, null, null, null, null, d0.plusDays(5), d0.plusDays(5), rt.getId()), 0, 20, null).getContent();
        assertEquals(1, hits.size());
        BookingSummaryResponse.Stay stay = hits.get(0).stay();
        assertEquals("Double Patio", stay.roomTypeName());
        assertEquals(d0.plusDays(5), stay.checkInDate());
        assertEquals(2, stay.nights());
        assertEquals(List.of("HOTEL"), hits.get(0).offerTypes());

        assertTrue(bookingService.list(supplier.getId(), "supplier",
                new BookingService.Filters(null, null, null, null, null, null, null, null, d0.plusDays(6), null, null), 0, 20, null).getContent().isEmpty(),
                "Arrivée antérieure au filtre");

        BookingResponse detail = bookingService.get(supplier.getId(), created.id());
        assertEquals("+212611223344", detail.contactPhone());
        assertEquals("Arrivée tardive", detail.notes());
        assertEquals(2, detail.items().get(0).nights());
    }

    @Test
    @DisplayName("Arrivée : enregistrée par l’établissement le jour J, une seule fois ; refusée à un autre fournisseur")
    void checkInByOwningHotel() {
        Hotel h = hotelWithRoom(2, today, today.plusDays(10));
        HotelRoomType rt = h.getRoomTypes().get(0);
        BookingResponse created = book(h, rt, today, today.plusDays(2), 1);

        BookingResponse view = bookingService.get(supplier.getId(), created.id());
        assertTrue(view.canCheckIn());
        assertTrue(view.canMarkNoShow());
        assertTrue(view.canCollect(), "Paiement à l’arrivée encaissable par l’établissement");

        BookingResponse arrived = bookingService.checkIn(supplier.getId(), created.id());
        assertNotNull(arrived.checkedInAt());
        assertFalse(arrived.canCheckIn());
        assertFalse(arrived.canMarkNoShow(), "Un client arrivé ne peut plus être déclaré non présenté");
        assertThrows(BusinessException.class, () -> bookingService.checkIn(supplier.getId(), created.id()));
        assertThrows(BusinessException.class, () -> bookingService.noShow(supplier.getId(), created.id()));
        assertThrows(BusinessException.class, () -> bookingService.checkIn(otherSupplier.getId(), created.id()));
    }

    @Test
    @DisplayName("Arrivée : impossible avant le jour d’arrivée")
    void checkInNotBeforeArrivalDay() {
        Hotel h = hotelWithRoom(2, today, today.plusDays(10));
        BookingResponse created = book(h, h.getRoomTypes().get(0), today.plusDays(3), today.plusDays(4), 1);
        assertFalse(bookingService.get(supplier.getId(), created.id()).canCheckIn());
        assertThrows(BusinessException.class, () -> bookingService.checkIn(supplier.getId(), created.id()));
        assertThrows(BusinessException.class, () -> bookingService.noShow(supplier.getId(), created.id()));
    }

    @Test
    @DisplayName("Non présenté : réservation annulée et nuits remises en vente")
    void noShowReleasesNights() {
        Hotel h = hotelWithRoom(2, today, today.plusDays(10));
        HotelRoomType rt = h.getRoomTypes().get(0);
        BookingResponse created = book(h, rt, today, today.plusDays(2), 2);
        assertEquals(2, roomTypeService.occupancy(h.getId(), today, today.plusDays(1), supplier.getId()).rows().get(0).nights().get(0).booked());

        BookingResponse cancelled = bookingService.noShow(supplier.getId(), created.id());
        assertEquals(BookingStatus.CANCELLED, cancelled.status());
        assertNotNull(cancelled.noShowAt());
        assertEquals(0, roomTypeService.occupancy(h.getId(), today, today.plusDays(1), supplier.getId()).rows().get(0).nights().get(0).booked());
    }

    @Test
    @DisplayName("Planning : fermer, rouvrir avec un prix, puis restaurer ; fermeture refusée sur une nuit réservée")
    void nightsCanBeClosedOpenedAndRestored() {
        Hotel h = hotelWithRoom(3, today, today.plusDays(20));
        HotelRoomType rt = h.getRoomTypes().get(0);
        LocalDate n = today.plusDays(5);

        roomTypeService.updateNights(rt.getId(), new HotelRoomTypeService.NightsRequest(n, n.plusDays(1), "CLOSE", null, null, null), supplier.getId());
        assertNull(roomTypeService.occupancy(h.getId(), n, n.plusDays(1), supplier.getId()).rows().get(0).nights().get(0).capacity());
        assertEquals(2, rt.getAvailabilities().size(), "La période est coupée en deux autour de la nuit fermée");

        roomTypeService.updateNights(rt.getId(), new HotelRoomTypeService.NightsRequest(n, n.plusDays(1), "OPEN", 2, new BigDecimal("1100"), null), supplier.getId());
        HotelRoomTypeService.OccupancyNight night = roomTypeService.occupancy(h.getId(), n, n.plusDays(1), supplier.getId()).rows().get(0).nights().get(0);
        assertEquals(2, night.capacity());
        assertEquals(0, new BigDecimal("1100").compareTo(night.price()));

        var periods = roomTypeService.updateNights(rt.getId(), new HotelRoomTypeService.NightsRequest(n, n.plusDays(1), "OPEN", 3, null, 1), supplier.getId());
        assertEquals(1, periods.size(), "Les périodes identiques sont fusionnées");

        book(h, rt, today.plusDays(8), today.plusDays(9), 1);
        assertThrows(BusinessException.class, () -> roomTypeService.updateNights(rt.getId(),
                new HotelRoomTypeService.NightsRequest(today.plusDays(8), today.plusDays(9), "CLOSE", null, null, null), supplier.getId()));
        assertThrows(BusinessException.class, () -> roomTypeService.updateNights(rt.getId(),
                new HotelRoomTypeService.NightsRequest(today.minusDays(2), today.minusDays(1), "CLOSE", null, null, null), supplier.getId()));
        assertThrows(ForbiddenException.class, () -> roomTypeService.updateNights(rt.getId(),
                new HotelRoomTypeService.NightsRequest(n, n.plusDays(1), "CLOSE", null, null, null), otherSupplier.getId()));
    }
}
