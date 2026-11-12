package com.agence.voyage.booking;

import com.agence.voyage.dto.CartItemRequest;
import com.agence.voyage.dto.CreateBookingRequest;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.InsufficientCapacityException;
import com.agence.voyage.repository.*;
import com.agence.voyage.service.BookingService;
import com.agence.voyage.service.CartService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@EnabledIfSystemProperty(named = "mariadb.validate", matches = "true")
@TestPropertySource(properties = {
    "spring.datasource.url=jdbc:mysql://localhost:3306/travel_agency_concurrency_tmp?useSSL=false&serverTimezone=UTC",
    "spring.datasource.driver-class-name=com.mysql.cj.jdbc.Driver",
    "spring.datasource.username=root",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=validate",
    "spring.flyway.enabled=false",
    "app.seed.enabled=false",
    "booking.jobs.enabled=false",
    "app.scheduling.enabled=false",
    "logging.level.org.hibernate.SQL=DEBUG"
})
@DisplayName("Test de concurrence réel sur MariaDB : 2 threads sur la dernière chambre (Point 4)")
class MariaDbHotelConcurrencyIntegrationTest {

    @Autowired private CartService cartService;
    @Autowired private BookingService bookingService;
    @Autowired private OfferRepository offerRepository;
    @Autowired private HotelRoomTypeRepository roomTypeRepository;
    @Autowired private OfferAvailabilityRepository availabilityRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;
    @Autowired private BookingRepository bookingRepository;
    @Autowired private BookingItemRepository bookingItemRepository;

    @Test
    @DisplayName("2 threads concurrents sur la dernière chambre : 1 gagnant, 1 perdant avec InsufficientCapacityException (409)")
    void testConcurrentBookingLastRoomMariaDb() throws Exception {
        LocalDate today = LocalDate.now(com.agence.voyage.service.BookingPricing.CASABLANCA_ZONE).plusDays(1);
        LocalDate checkIn = today.plusDays(10);
        LocalDate checkOut = today.plusDays(15);

        // Créer les entités de test avec emails uniques
        String suffix = "_" + System.currentTimeMillis();
        User clientA = userRepository.save(new User("Client A", "client_a" + suffix + "@test.ma", "password123", Role.CLIENT));
        User clientB = userRepository.save(new User("Client B", "client_b" + suffix + "@test.ma", "password123", Role.CLIENT));
        User supplier = userRepository.save(new User("Supplier Conc", "sup" + suffix + "@test.ma", "password123", Role.SUPPLIER));

        City city = new City();
        city.setName("Agadir Conc " + suffix);
        city.setNormalizedName("agadir conc " + suffix);
        city = cityRepository.save(city);

        Hotel hotel = new Hotel();
        hotel.setTitle("Hotel Concurrence MariaDB");
        hotel.setCity(city);
        hotel.setSupplier(supplier);
        hotel.setStars(4);
        hotel.setRoomType("Chambre");
        hotel.setBasePrice(900.0);
        hotel.setActive(true);
        hotel.setAllowsPayOnArrival(true);
        hotel.setRoomTypes(new ArrayList<>());
        hotel.setAvailabilities(new ArrayList<>());
        hotel = offerRepository.save(hotel);

        // Chambre avec exactement 1 chambre physique disponible (total_rooms = 1)
        HotelRoomType singleRoom = new HotelRoomType();
        singleRoom.setHotel(hotel);
        singleRoom.setName("Chambre Unique");
        singleRoom.setMaxAdults(2);
        singleRoom.setMaxChildren(0);
        singleRoom.setTotalRooms(1);
        singleRoom.setPricePerNight(new BigDecimal("900.00"));
        singleRoom.setActive(true);
        singleRoom = roomTypeRepository.save(singleRoom);

        // Période avec capacité = 1
        OfferAvailability period = new OfferAvailability(
                singleRoom,
                today.atTime(14, 0),
                today.plusMonths(3).atTime(12, 0),
                1,
                new BigDecimal("900.00"),
                1
        );
        hotel.getAvailabilities().add(period);
        singleRoom.getAvailabilities().add(period);

        hotel.getRoomTypes().add(singleRoom);
        hotel.syncBasePrice();
        hotel = offerRepository.save(hotel);
        period = hotel.getAvailabilities().get(0);

        // Les deux clients préparent leur panier pour la même chambre et les mêmes dates
        CartItemRequest reqA = new CartItemRequest();
        reqA.setOfferId(hotel.getId());
        reqA.setRoomTypeId(singleRoom.getId());
        reqA.setCheckInDate(checkIn);
        reqA.setCheckOutDate(checkOut);
        reqA.setRooms(1);
        reqA.setQuantity(1);
        cartService.addItem(clientA.getId(), reqA);

        CartItemRequest reqB = new CartItemRequest();
        reqB.setOfferId(hotel.getId());
        reqB.setRoomTypeId(singleRoom.getId());
        reqB.setCheckInDate(checkIn);
        reqB.setCheckOutDate(checkOut);
        reqB.setRooms(1);
        reqB.setQuantity(1);
        cartService.addItem(clientB.getId(), reqB);

        // Lancer les 2 réservations en parallèle strict via CountDownLatch
        int threadCount = 2;
        ExecutorService executor = Executors.newFixedThreadPool(threadCount);
        CountDownLatch readyGate = new CountDownLatch(threadCount);
        CountDownLatch startGate = new CountDownLatch(1);

        AtomicInteger successCount = new AtomicInteger(0);
        AtomicInteger capacityExceededCount = new AtomicInteger(0);
        AtomicInteger otherErrors = new AtomicInteger(0);

        Callable<Void> taskA = () -> {
            readyGate.countDown();
            startGate.await();
            try {
                bookingService.createFromCart(clientA.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212611111111", "Client A"));
                successCount.incrementAndGet();
            } catch (InsufficientCapacityException e) {
                capacityExceededCount.incrementAndGet();
            } catch (Exception e) {
                otherErrors.incrementAndGet();
            }
            return null;
        };

        Callable<Void> taskB = () -> {
            readyGate.countDown();
            startGate.await();
            try {
                bookingService.createFromCart(clientB.getId(), new CreateBookingRequest(PaymentMethod.ONLINE, "+212622222222", "Client B"));
                successCount.incrementAndGet();
            } catch (InsufficientCapacityException e) {
                capacityExceededCount.incrementAndGet();
            } catch (Exception e) {
                otherErrors.incrementAndGet();
            }
            return null;
        };

        Future<Void> f1 = executor.submit(taskA);
        Future<Void> f2 = executor.submit(taskB);

        readyGate.await();
        startGate.countDown(); // Déclenchement simultané

        f1.get(10, TimeUnit.SECONDS);
        f2.get(10, TimeUnit.SECONDS);
        executor.shutdown();

        // Vérifications strictes : un seul gagnant, un seul perdant
        assertEquals(1, successCount.get(), "Exactement 1 réservation doit réussir sur MariaDB");
        assertEquals(1, capacityExceededCount.get(), "L'autre réservation doit échouer avec InsufficientCapacityException (HTTP 409)");
        assertEquals(0, otherErrors.get(), "Aucune erreur inattendue (deadlock non géré, NPE, etc.) ne doit survenir");

        // Vérifier que la table booking_items ne contient qu'une seule réservation pour cette chambre
        final Long targetRoomTypeId = singleRoom.getId();
        long count = bookingItemRepository.findAll().stream()
                .filter(i -> i.getHotelRoomType() != null && i.getHotelRoomType().getId().equals(targetRoomTypeId))
                .count();
        assertEquals(1, count, "La base MariaDB ne doit contenir qu'une seule réservation pour cette chambre");
    }
}
