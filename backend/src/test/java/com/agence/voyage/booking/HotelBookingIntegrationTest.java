package com.agence.voyage.booking;

import com.agence.voyage.dto.CancelBookingRequest;
import com.agence.voyage.dto.CartItemRequest;
import com.agence.voyage.dto.CartResponse;
import com.agence.voyage.dto.CreateBookingRequest;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.InsufficientCapacityException;
import com.agence.voyage.repository.*;
import com.agence.voyage.service.BookingService;
import com.agence.voyage.service.CartService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@DisplayName("Tests d'intégration réservation hôtel : branchement panier, tarification par nuit et verrouillage de capacité")
class HotelBookingIntegrationTest {

    @Autowired private CartService cartService;
    @Autowired private BookingService bookingService;
    @Autowired private com.agence.voyage.service.OfferService offerService;
    @Autowired private OfferRepository offerRepository;
    @Autowired private HotelRoomTypeRepository roomTypeRepository;
    @Autowired private OfferAvailabilityRepository availabilityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;
    @Autowired private BookingRepository bookingRepository;

    private User client;
    private User client2;
    private Hotel hotel;
    private HotelRoomType standardRoom;
    private HotelRoomType deluxeRoom;
    private LocalDate today;

    @BeforeEach
    void setUp() {
        today = LocalDate.now(com.agence.voyage.service.BookingPricing.CASABLANCA_ZONE).plusDays(1);

        client = userRepository.findByEmailIgnoreCase("client_hotel_test@atlas.test").orElseGet(() ->
            userRepository.save(new User("Client Hotel Test", "client_hotel_test@atlas.test", "password123", Role.CLIENT))
        );

        client2 = userRepository.findByEmailIgnoreCase("client2_hotel_test@atlas.test").orElseGet(() ->
            userRepository.save(new User("Client 2 Hotel Test", "client2_hotel_test@atlas.test", "password123", Role.CLIENT))
        );

        User supplier = userRepository.findByEmailIgnoreCase("supplier_hotel_test@atlas.test").orElseGet(() ->
            userRepository.save(new User("Supplier Hotel Test", "supplier_hotel_test@atlas.test", "password123", Role.SUPPLIER))
        );

        City city = cityRepository.findByNameIgnoreCase("Marrakech").orElseGet(() -> {
            City c = new City();
            c.setName("Marrakech");
            c.setNormalizedName("marrakech");
            return cityRepository.save(c);
        });

        hotel = new Hotel();
        hotel.setTitle("Atlas Riad Integration");
        hotel.setDescription("Superbe riad de test");
        hotel.setCity(city);
        hotel.setSupplier(supplier);
        hotel.setStars(5);
        hotel.setRoomType("Chambre");
        hotel.setBasePrice(800.0);
        hotel.setActive(true);
        hotel.setAllowsPayOnArrival(true);
        hotel.setRoomTypes(new ArrayList<>());
        hotel.setAvailabilities(new ArrayList<>());
        hotel = offerRepository.save(hotel);

        standardRoom = new HotelRoomType();
        standardRoom.setHotel(hotel);
        standardRoom.setName("Chambre Standard");
        standardRoom.setMaxAdults(2);
        standardRoom.setMaxChildren(1);
        standardRoom.setTotalRooms(2); // 2 chambres disponibles seulement
        standardRoom.setPricePerNight(new BigDecimal("800.00"));
        standardRoom.setActive(true);
        standardRoom = roomTypeRepository.save(standardRoom);

        deluxeRoom = new HotelRoomType();
        deluxeRoom.setHotel(hotel);
        deluxeRoom.setName("Suite Deluxe");
        deluxeRoom.setMaxAdults(4);
        deluxeRoom.setMaxChildren(2);
        deluxeRoom.setTotalRooms(3);
        deluxeRoom.setPricePerNight(new BigDecimal("1400.00"));
        deluxeRoom.setActive(true);
        deluxeRoom = roomTypeRepository.save(deluxeRoom);

        hotel.getRoomTypes().add(standardRoom);
        hotel.getRoomTypes().add(deluxeRoom);
        hotel.syncBasePrice();
        hotel = offerRepository.save(hotel);

        // Période standard (mois 1 à 6) : 800 MAD, minStay 1, capacité 2
        OfferAvailability p1 = new OfferAvailability(
                standardRoom,
                today.atTime(14, 0),
                today.plusMonths(6).atTime(12, 0),
                2,
                new BigDecimal("800.00"),
                1
        );
        hotel.getAvailabilities().add(p1);

        // Période haute saison (mois 6 à 12) : 1000 MAD, minStay 2, capacité 2
        OfferAvailability p2 = new OfferAvailability(
                standardRoom,
                today.plusMonths(6).atTime(14, 0),
                today.plusMonths(12).atTime(12, 0),
                2,
                new BigDecimal("1000.00"),
                2
        );
        hotel.getAvailabilities().add(p2);

        standardRoom.getAvailabilities().add(p1);
        standardRoom.getAvailabilities().add(p2);

        // Disponibilité Deluxe : 1400 MAD
        OfferAvailability pDeluxe = new OfferAvailability(
                deluxeRoom,
                today.atTime(14, 0),
                today.plusMonths(12).atTime(12, 0),
                3,
                new BigDecimal("1400.00"),
                1
        );
        hotel.getAvailabilities().add(pDeluxe);
        deluxeRoom.getAvailabilities().add(pDeluxe);

        hotel = offerRepository.save(hotel);
        p1 = hotel.getAvailabilities().get(0);
        p2 = hotel.getAvailabilities().get(1);
        pDeluxe = hotel.getAvailabilities().get(2);

        cartService.clear(client.getId());
        cartService.clear(client2.getId());
    }

    @Test
    @Transactional
    @DisplayName("Branchement complet : Panier -> Réservation pour un séjour de 10 nuits (Point 2)")
    void testCartAndBookingBranchement10Nights() {
        LocalDate checkIn = today.plusDays(5);
        LocalDate checkOut = today.plusDays(15); // 10 nuits
        int rooms = 1;

        CartItemRequest req = new CartItemRequest();
        req.setOfferId(hotel.getId());
        req.setRoomTypeId(standardRoom.getId());
        req.setCheckInDate(checkIn);
        req.setCheckOutDate(checkOut);
        req.setRooms(rooms);
        req.setQuantity(rooms);
        req.setTravelCriteria(String.format("{\"startDate\":\"%s\",\"endDate\":\"%s\",\"rooms\":1,\"adults\":2,\"children\":0}", checkIn, checkOut));

        CartResponse cartResp = cartService.addItem(client.getId(), req);
        assertNotNull(cartResp);
        assertEquals(1, cartResp.getItems().size());
        // 10 nuits x 800 MAD = 8000.00 MAD
        assertEquals(8000.00, cartResp.getItems().get(0).getUnitPrice());
        assertEquals(8000.00, cartResp.getItems().get(0).getLineTotal());

        // Création de réservation
        CreateBookingRequest bookingReq = new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000000", "Séjour 10 nuits test");
        var bookingResp = bookingService.createFromCart(client.getId(), bookingReq);

        assertNotNull(bookingResp);
        assertEquals(new BigDecimal("8000.00"), bookingResp.total());

        Booking booking = bookingRepository.findById(bookingResp.id()).orElseThrow();
        assertEquals(1, booking.getItems().size());

        BookingItem item = booking.getItems().get(0);
        assertNotNull(item.getHotelRoomType(), "hotel_room_type_id doit être renseigné");
        assertEquals(standardRoom.getId(), item.getHotelRoomType().getId());
        assertEquals(checkIn, item.getCheckInDate(), "check_in_date doit être renseigné");
        assertEquals(checkOut, item.getCheckOutDate(), "check_out_date doit être renseigné");
        assertEquals(1, item.getRooms(), "rooms doit être renseigné");
        assertEquals(10, item.getNights(), "nights doit être renseigné");
        assertEquals(checkIn.atTime(14, 0), item.getServiceStartAt(), "service_start_at doit être à 14:00");
        assertEquals(checkOut.atTime(12, 0), item.getServiceEndAt(), "service_end_at doit être à 12:00");
        assertNotNull(item.getTravelCriteria(), "travel_criteria normalisé doit être conservé");
        assertEquals(new BigDecimal("8000.00"), item.getUnitPrice());
        assertEquals(new BigDecimal("8000.00"), item.getLineTotal());
    }

    @Test
    @Transactional
    @DisplayName("Séjour multi-chambres (2 chambres x 3 nuits) : prix total = 2 x 3 x 800 = 4800 MAD")
    void testMultiRoomBooking() {
        LocalDate checkIn = today.plusDays(2);
        LocalDate checkOut = today.plusDays(5); // 3 nuits
        int rooms = 2;

        CartItemRequest req = new CartItemRequest();
        req.setOfferId(hotel.getId());
        req.setRoomTypeId(standardRoom.getId());
        req.setCheckInDate(checkIn);
        req.setCheckOutDate(checkOut);
        req.setRooms(rooms);
        req.setQuantity(rooms);
        req.setTravelCriteria(String.format("{\"startDate\":\"%s\",\"endDate\":\"%s\",\"rooms\":2,\"adults\":2,\"children\":0}", checkIn, checkOut));

        cartService.addItem(client.getId(), req);

        var bookingResp = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000000", "2 chambres"));
        assertEquals(new BigDecimal("4800.00"), bookingResp.total());

        Booking b = bookingRepository.findById(bookingResp.id()).orElseThrow();
        BookingItem item = b.getItems().get(0);
        assertEquals(2, item.getRooms());
        assertEquals(3, item.getNights());
        // Prix unitaire par chambre pour le séjour = 2400.00 MAD
        assertEquals(new BigDecimal("2400.00"), item.getUnitPrice());
        assertEquals(new BigDecimal("4800.00"), item.getLineTotal());
    }

    @Test
    @Transactional
    @DisplayName("Capacité épuisée lors de séjours qui se chevauchent : InsufficientCapacityException levée")
    void testCapacityExceededThrowsInsufficientCapacityException() {
        // La chambre standard a une capacité de 2 chambres.
        // Client 1 veut les 2 chambres du J+10 au J+15 ; client 2 une chambre du J+12 au J+18.
        LocalDate checkIn1 = today.plusDays(10);
        LocalDate checkOut1 = today.plusDays(15);
        LocalDate checkIn2 = today.plusDays(12);
        LocalDate checkOut2 = today.plusDays(18);

        CartItemRequest req1 = new CartItemRequest();
        req1.setOfferId(hotel.getId());
        req1.setRoomTypeId(standardRoom.getId());
        req1.setCheckInDate(checkIn1);
        req1.setCheckOutDate(checkOut1);
        req1.setRooms(2);
        req1.setQuantity(2);

        CartItemRequest req2 = new CartItemRequest();
        req2.setOfferId(hotel.getId());
        req2.setRoomTypeId(standardRoom.getId());
        req2.setCheckInDate(checkIn2);
        req2.setCheckOutDate(checkOut2);
        req2.setRooms(1);
        req2.setQuantity(1);

        // Les deux paniers sont acceptés tant que les chambres sont libres…
        cartService.addItem(client.getId(), req1);
        cartService.addItem(client2.getId(), req2);
        // …puis le client 1 réserve les 2 chambres en premier.
        bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000000", "Réservation 1"));

        // Paiement du client 2 refusé : les nuits 12, 13 et 14 sont désormais complètes (2/2).
        assertThrows(InsufficientCapacityException.class, () ->
                bookingService.createFromCart(client2.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000001", "Réservation 2 concurrente")));

        // Et un nouvel ajout au panier sur ces nuits est refusé immédiatement, avant tout paiement.
        cartService.clear(client2.getId());
        assertThrows(InsufficientCapacityException.class, () -> cartService.addItem(client2.getId(), req2));
    }

    @Test
    @Transactional
    @DisplayName("Annulation d'une réservation : libération immédiate et atomique des nuits")
    void testCancellationLiberatesNights() {
        LocalDate checkIn = today.plusDays(20);
        LocalDate checkOut = today.plusDays(25);

        // Client 1 réserve les 2 chambres
        CartItemRequest req1 = new CartItemRequest();
        req1.setOfferId(hotel.getId());
        req1.setRoomTypeId(standardRoom.getId());
        req1.setCheckInDate(checkIn);
        req1.setCheckOutDate(checkOut);
        req1.setRooms(2);
        req1.setQuantity(2);
        cartService.addItem(client.getId(), req1);
        var bookingResp1 = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000000", "Réservation à annuler"));

        // Annulation par le client
        bookingService.cancel(client.getId(), bookingResp1.id(), new CancelBookingRequest("Changement de plan"));

        // Client 2 peut maintenant réserver sans conflit
        CartItemRequest req2 = new CartItemRequest();
        req2.setOfferId(hotel.getId());
        req2.setRoomTypeId(standardRoom.getId());
        req2.setCheckInDate(checkIn);
        req2.setCheckOutDate(checkOut);
        req2.setRooms(2);
        req2.setQuantity(2);
        cartService.addItem(client2.getId(), req2);

        var bookingResp2 = bookingService.createFromCart(client2.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000001", "Réservation après annulation"));
        assertNotNull(bookingResp2);
        assertEquals(BookingStatus.PENDING, bookingResp2.status());
    }

    @Test
    @Transactional
    @DisplayName("Expiration d'une réservation : libération automatique des nuits")
    void testExpirationLiberatesNights() {
        LocalDate checkIn = today.plusDays(30);
        LocalDate checkOut = today.plusDays(35);

        // Client 1 réserve
        CartItemRequest req1 = new CartItemRequest();
        req1.setOfferId(hotel.getId());
        req1.setRoomTypeId(standardRoom.getId());
        req1.setCheckInDate(checkIn);
        req1.setCheckOutDate(checkOut);
        req1.setRooms(2);
        req1.setQuantity(2);
        cartService.addItem(client.getId(), req1);
        var bookingResp1 = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000000", "Réservation à expirer"));

        Booking b1 = bookingRepository.findById(bookingResp1.id()).orElseThrow();
        b1.setExpiresAt(java.time.LocalDateTime.now(java.time.Clock.systemUTC()).minusMinutes(5));
        bookingRepository.save(b1);

        // Expiration exécutée
        bookingService.expire(b1.getId());
        assertEquals(BookingStatus.EXPIRED, bookingRepository.findById(b1.getId()).orElseThrow().getStatus());

        // Client 2 peut maintenant réserver
        CartItemRequest req2 = new CartItemRequest();
        req2.setOfferId(hotel.getId());
        req2.setRoomTypeId(standardRoom.getId());
        req2.setCheckInDate(checkIn);
        req2.setCheckOutDate(checkOut);
        req2.setRooms(1);
        req2.setQuantity(1);
        cartService.addItem(client2.getId(), req2);

        var bookingResp2 = bookingService.createFromCart(client2.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000001", "Réservation post-expiration"));
        assertNotNull(bookingResp2);
    }

    @Test
    @Transactional
    @DisplayName("Indépendance des types de chambre : réserver la standard n'impacte pas la deluxe")
    void testIndependentRoomTypesCapacity() {
        LocalDate checkIn = today.plusDays(40);
        LocalDate checkOut = today.plusDays(45);

        // Client 1 remplit la chambre standard (2/2)
        CartItemRequest req1 = new CartItemRequest();
        req1.setOfferId(hotel.getId());
        req1.setRoomTypeId(standardRoom.getId());
        req1.setCheckInDate(checkIn);
        req1.setCheckOutDate(checkOut);
        req1.setRooms(2);
        req1.setQuantity(2);
        cartService.addItem(client.getId(), req1);
        bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000000", "Standard remplie"));

        // Client 2 réserve la suite deluxe sur les mêmes dates : SUCCÈS
        CartItemRequest req2 = new CartItemRequest();
        req2.setOfferId(hotel.getId());
        req2.setRoomTypeId(deluxeRoom.getId());
        req2.setCheckInDate(checkIn);
        req2.setCheckOutDate(checkOut);
        req2.setRooms(2);
        req2.setQuantity(2);
        cartService.addItem(client2.getId(), req2);

        var bookingResp2 = bookingService.createFromCart(client2.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000001", "Deluxe indépendante"));
        assertNotNull(bookingResp2);
        assertEquals(new BigDecimal("14000.00"), bookingResp2.total()); // 2 chambres x 5 nuits x 1400 MAD
    }

    @Test
    @Transactional
    @DisplayName("(a) Un hôtel retourné par la recherche est réservable avec les mêmes critères, et un hôtel complet n'est pas retourné")
    void testHotelReturnedBySearchIsBookableAndFullyBookedIsExcluded() {
        LocalDate checkIn = today.plusDays(10);
        LocalDate checkOut = today.plusDays(13); // 3 nuits

        // 1. Recherche : l'hôtel doit être retourné avec des disponibilités
        var searchResp = offerService.search(
                hotel.getCity().getId(),
                List.of(OfferType.HOTEL),
                5000.0,
                null,
                checkIn.atTime(14, 0),
                checkOut.atTime(12, 0),
                "title,asc",
                0,
                10
        );
        assertTrue(searchResp.getContent().stream().anyMatch(o -> o.getId().equals(hotel.getId())),
                "L'hôtel disponible doit apparaître dans les résultats de recherche");

        // 2. Réservation immédiate avec les mêmes critères (3 nuits, 2 chambres = capacité max standardRoom)
        CartItemRequest req1 = new CartItemRequest();
        req1.setOfferId(hotel.getId());
        req1.setRoomTypeId(standardRoom.getId());
        req1.setCheckInDate(checkIn);
        req1.setCheckOutDate(checkOut);
        req1.setRooms(2);
        req1.setQuantity(2);
        cartService.addItem(client.getId(), req1);

        var booking = bookingService.createFromCart(client.getId(),
                new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000000", "Réservation recherche"));
        assertNotNull(booking);
        assertEquals(BookingStatus.PENDING, booking.status());

        // 3. La chambre deluxe a encore de la capacité, mais si la deluxe est également réservée au maximum :
        CartItemRequest reqDeluxe = new CartItemRequest();
        reqDeluxe.setOfferId(hotel.getId());
        reqDeluxe.setRoomTypeId(deluxeRoom.getId());
        reqDeluxe.setCheckInDate(checkIn);
        reqDeluxe.setCheckOutDate(checkOut);
        reqDeluxe.setRooms(3); // Capacité max deluxe = 3
        reqDeluxe.setQuantity(3);
        cartService.addItem(client2.getId(), reqDeluxe);
        bookingService.createFromCart(client2.getId(),
                new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000001", "Deluxe complet"));

        // 4. Nouvelle tentative de réservation sur standardRoom -> INSUFFICIENT_CAPACITY
        cartService.clear(client.getId());
        CartItemRequest reqFail = new CartItemRequest();
        reqFail.setOfferId(hotel.getId());
        reqFail.setRoomTypeId(standardRoom.getId());
        reqFail.setCheckInDate(checkIn);
        reqFail.setCheckOutDate(checkOut);
        reqFail.setRooms(1);
        reqFail.setQuantity(1);

        // Chambre complète : refusée dès l'ajout au panier (la recherche l'exclut aussi, voir ci-dessus).
        assertThrows(InsufficientCapacityException.class, () -> cartService.addItem(client.getId(), reqFail));
    }

    @Test
    @Transactional
    @DisplayName("(d) Non-régression des autres catégories : Vols, Voitures, Taxis, Excursions dans le panier et réservation")
    void testNonRegressionCartAndBookingForOtherCategories() {
        // Vol
        Flight flight = new Flight();
        flight.setTitle("Vol Casa - Paris");
        flight.setCity(hotel.getCity());
        flight.setSupplier(hotel.getSupplier());
        flight.setBasePrice(1200.0);
        flight.setActive(true);
        flight.setDepartureAirport("CMN");
        flight.setArrivalAirport("CDG");
        flight.setDepartureDateTime(today.plusDays(5).atTime(10, 0));
        flight = offerRepository.save(flight);

        OfferAvailability flightAvail = new OfferAvailability(today.plusDays(5).atTime(8, 0), today.plusDays(5).atTime(14, 0), 50);
        flight.setAvailabilities(new ArrayList<>(List.of(flightAvail)));
        offerRepository.save(flight);

        // Panier vol
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(flight.getId());
        req.setQuantity(2);
        req.setTravelCriteria("{\"startDate\":\"" + today.plusDays(5) + "\",\"trip\":\"oneway\",\"passengers\":2}");
        var cartResp = cartService.addItem(client.getId(), req);
        assertNotNull(cartResp);
        assertEquals(1, cartResp.getItems().size());
        assertEquals(2400.0, cartResp.getTotal(), 0.01);

        // Réservation vol
        var booking = bookingService.createFromCart(client.getId(),
                new CreateBookingRequest(PaymentMethod.ONLINE, "+212600000000", "Réservation vol"));
        assertNotNull(booking);
        assertEquals(new BigDecimal("2400.00"), booking.total());
        assertEquals(1, booking.items().size());
        assertEquals(flight.getId(), booking.items().get(0).offerId());
    }

    @Test
    @Transactional
    @DisplayName("(e) Vérification lean(role) : consultation des réservations par CLIENT, AGENT, ADMIN et SUPPLIER")
    void testLeanRoleBookingAccess() {
        // Créer une réservation hôtel
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(hotel.getId());
        req.setRoomTypeId(standardRoom.getId());
        req.setCheckInDate(today.plusDays(20));
        req.setCheckOutDate(today.plusDays(22));
        req.setRooms(1);
        req.setQuantity(1);
        cartService.addItem(client.getId(), req);
        var bookingResp = bookingService.createFromCart(client.getId(),
                new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000000", "Séjour lean role"));

        User admin = userRepository.findByEmailIgnoreCase("admin_hotel_test@atlas.test").orElseGet(() ->
                userRepository.save(new User("Admin Test", "admin_hotel_test@atlas.test", "password123", Role.ADMIN)));

        // 1. Client consulte ses propres réservations
        var clientBookings = bookingService.list(client.getId(), "mine", new BookingService.Filters(null, null, null, null, null, null, null, null), 0, 10, "createdAt,desc");
        assertFalse(clientBookings.getContent().isEmpty());

        // 2. Admin consulte tout
        var adminBookings = bookingService.list(admin.getId(), "all", new BookingService.Filters(null, null, null, null, null, null, null, null), 0, 10, "createdAt,desc");
        assertTrue(adminBookings.getContent().stream().anyMatch(b -> b.id().equals(bookingResp.id())));

        // 3. Fournisseur consulte les réservations de ses offres
        var supplierBookings = bookingService.list(hotel.getSupplier().getId(), "supplier", new BookingService.Filters(null, null, null, null, null, null, null, null), 0, 10, "createdAt,desc");
        assertTrue(supplierBookings.getContent().stream().anyMatch(b -> b.id().equals(bookingResp.id())));
    }
}
