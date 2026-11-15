package com.agence.voyage.booking;

import com.agence.voyage.dto.BookingResponse;
import com.agence.voyage.dto.CartItemRequest;
import com.agence.voyage.dto.CartResponse;
import com.agence.voyage.dto.CreateBookingRequest;
import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.repository.CityRepository;
import com.agence.voyage.repository.UserRepository;
import com.agence.voyage.service.BookingPricing;
import com.agence.voyage.service.BookingService;
import com.agence.voyage.service.CarFleet;
import com.agence.voyage.service.CartService;
import com.agence.voyage.service.OfferService;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Location de voiture : facturation au jour, flotte occupée jour par jour (sans décrémenter les périodes),
 * planning du loueur et remise / restitution du véhicule.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("Location de voiture : prix au jour, flotte et restitution")
class CarRentalIntegrationTest {

    @Autowired private OfferService offerService;
    @Autowired private CartService cartService;
    @Autowired private BookingService bookingService;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;

    private User renter;
    private User client;
    private City city;
    private LocalDate day;

    @BeforeEach
    void setUp() {
        String key = UUID.randomUUID().toString().substring(0, 8);
        renter = new User("Loueur " + key, "car-" + key + "@atlas.test", "x", Role.SUPPLIER);
        renter.setSupplierCategory(OfferType.CAR);
        renter = userRepository.save(renter);
        client = userRepository.save(new User("Client " + key, "cli-" + key + "@atlas.test", "x", Role.CLIENT));
        city = cityRepository.findByNameIgnoreCase("Marrakech").orElseGet(() -> cityRepository.save(new City("Marrakech", 31.63, -8.0)));
        day = LocalDate.now(BookingPricing.CASABLANCA_ZONE).plusDays(10);
    }

    private OfferRequest car(int fleet) {
        OfferRequest r = new OfferRequest();
        r.setType(OfferType.CAR);
        r.setTitle("Voiture test " + UUID.randomUUID().toString().substring(0, 6));
        r.setBasePrice(400.0);
        r.setCityId(city.getId());
        r.setSupplierId(renter.getId());
        r.setActive(true);
        r.setAllowsPayOnArrival(true);
        r.setBrand("Dacia");
        r.setModel("Duster");
        r.setPickupLocation("Marrakech");
        r.setAllowsDifferentDropoff(true);
        r.setDropoffLocations(List.of("Rabat"));
        r.setOneWayFee(100.0);
        r.setMinimumDriverAge(21);
        r.setMaximumDriverAge(75);
        r.setFleetSize(fleet);
        r.setCategory("SUV");
        OfferRequest.AvailabilityInput p = new OfferRequest.AvailabilityInput();
        p.setStartAt(LocalDate.now(BookingPricing.CASABLANCA_ZONE).atStartOfDay());
        p.setEndAt(day.plusDays(30).atStartOfDay());
        p.setCapacity(fleet);
        r.setAvailabilities(new ArrayList<>(List.of(p)));
        return r;
    }

    private String criteria(LocalDateTime from, LocalDateTime to, String dropoff) {
        return "{\"pickupDate\":\"" + from.toLocalDate() + "\",\"pickupTime\":\"" + from.toLocalTime() + "\",\"returnDate\":\"" + to.toLocalDate()
                + "\",\"returnTime\":\"" + to.toLocalTime() + "\",\"pickup\":\"Marrakech\",\"dropoff\":\"" + dropoff + "\",\"driverName\":\"Test\",\"driverAge\":\"30\"}";
    }

    private CartResponse add(Car c, LocalDateTime from, LocalDateTime to, String dropoff, int vehicles) {
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(c.getId());
        req.setQuantity(vehicles);
        req.setTravelCriteria(criteria(from, to, dropoff));
        return cartService.addItem(client.getId(), req);
    }

    private BookingResponse book(Car c, LocalDateTime from, LocalDateTime to) {
        add(c, from, to, "Marrakech", 1);
        return bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
    }

    @Test
    @DisplayName("Prix : chaque journée de 24 h commencée est facturée, plus le supplément de restitution ailleurs")
    void pricePerStartedDayAndOneWayFee() {
        assertEquals(2, CarFleet.days(day.atTime(10, 0), day.plusDays(2).atTime(10, 0)));
        assertEquals(3, CarFleet.days(day.atTime(10, 0), day.plusDays(2).atTime(11, 0)));
        Car c = (Car) offerService.create(car(2));

        CartResponse cart = add(c, day.atTime(10, 0), day.plusDays(2).atTime(11, 0), "Rabat", 1);
        assertEquals(1300.0, cart.getItems().get(0).getLineTotal(), 0.001, "3 jours × 400 + 100 de restitution à Rabat");
        assertEquals(3, cart.getItems().get(0).getRentalDays());

        BookingResponse b = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        assertEquals(0, new BigDecimal("1300.00").compareTo(b.total()));
    }

    @Test
    @DisplayName("Flotte : les locations se chevauchent jour par jour sans bloquer toute la période")
    void fleetIsOccupiedDayByDay() {
        Car c = (Car) offerService.create(car(2));
        book(c, day.atTime(9, 0), day.plusDays(2).atTime(9, 0));             // jours J et J+1
        BookingResponse second = book(c, day.plusDays(1).atTime(10, 0), day.plusDays(2).atTime(10, 0)); // J+1 : flotte complète

        assertThrows(BusinessException.class, () -> add(c, day.plusDays(1).atTime(12, 0), day.plusDays(2).atTime(12, 0), "Marrakech", 1),
                "J+1 est complet");
        assertEquals(2, c.getAvailabilities().get(0).getCapacity(), "La capacité de la période n'est jamais décrémentée");

        // J+2 : le premier véhicule est rendu à 9 h, le second à 10 h : deux véhicules libres à 12 h.
        CartResponse later = add(c, day.plusDays(2).atTime(12, 0), day.plusDays(3).atTime(12, 0), "Marrakech", 2);
        assertTrue(later.getItems().get(0).isAvailable());
        cartService.clear(client.getId());

        // Annuler la seconde location libère J+1.
        bookingService.cancel(client.getId(), second.id(), null);
        assertTrue(add(c, day.plusDays(1).atTime(12, 0), day.plusDays(2).atTime(12, 0), "Marrakech", 1).getItems().get(0).isAvailable());
    }

    @Test
    @DisplayName("Planning : un jour loué ne peut pas être fermé ; un prix du jour s'applique au devis")
    void fleetDaysEditing() {
        Car c = (Car) offerService.create(car(2));
        book(c, day.atTime(10, 0), day.plusDays(1).atTime(10, 0));
        assertThrows(BusinessException.class, () -> offerService.updateFleetDays(c.getId(),
                new OfferService.FleetDaysRequest(day, day.plusDays(1), "CLOSE", null, null), renter.getId()));
        assertThrows(BusinessException.class, () -> offerService.updateFleetDays(c.getId(),
                new OfferService.FleetDaysRequest(day.plusDays(3), day.plusDays(4), "OPEN", 3, null), renter.getId()), "Au plus la flotte");

        offerService.updateFleetDays(c.getId(), new OfferService.FleetDaysRequest(day.plusDays(3), day.plusDays(4), "OPEN", 2, new BigDecimal("600")), renter.getId());
        OfferService.CarQuoteView q = offerService.carQuote(c.getId(), day.plusDays(2).atTime(10, 0), day.plusDays(4).atTime(10, 0), "Marrakech", null, 1);
        assertEquals(0, new BigDecimal("1000.00").compareTo(q.total()), "400 (J+2) + 600 (J+3)");

        offerService.updateFleetDays(c.getId(), new OfferService.FleetDaysRequest(day.plusDays(5), day.plusDays(6), "CLOSE", null, null), renter.getId());
        assertNotNull(offerService.carQuote(c.getId(), day.plusDays(5).atTime(10, 0), day.plusDays(6).atTime(10, 0), "Marrakech", null, 1).problem());
    }

    @Test
    @DisplayName("Durée minimale de location")
    void minimumRentalDays() {
        OfferRequest r = car(1);
        r.setMinimumRentalDays(3);
        Car c = (Car) offerService.create(r);
        assertThrows(BusinessException.class, () -> add(c, day.atTime(10, 0), day.plusDays(2).atTime(10, 0), "Marrakech", 1));
    }

    @Test
    @DisplayName("Remise puis restitution du véhicule par le loueur")
    void vehicleHandOverAndReturn() {
        Car c = (Car) offerService.create(car(1));
        LocalDateTime soon = LocalDateTime.now(BookingPricing.CASABLANCA_ZONE).plusMinutes(5).withSecond(0).withNano(0);
        BookingResponse b = book(c, soon, soon.plusDays(1));
        assertThrows(BusinessException.class, () -> bookingService.returnVehicle(renter.getId(), b.id()), "Pas de restitution avant la remise");

        BookingResponse handed = bookingService.checkIn(renter.getId(), b.id());
        assertTrue(handed.canReturn());
        assertFalse(handed.canCancel(), "Véhicule remis : plus d'annulation");
        assertThrows(BusinessException.class, () -> bookingService.cancel(client.getId(), b.id(), null));
        BookingResponse returned = bookingService.returnVehicle(renter.getId(), b.id());
        assertNotNull(returned.returnedAt());
        assertFalse(returned.canReturn());
    }
}
