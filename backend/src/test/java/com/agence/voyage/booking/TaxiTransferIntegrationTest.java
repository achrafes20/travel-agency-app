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
 * Transferts : véhicules selon les passagers, prix par véhicule (trajet ou aller-retour),
 * flotte occupée trajet par trajet sans décrémenter les périodes.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("Transferts : véhicules, aller-retour et occupation de la flotte")
class TaxiTransferIntegrationTest {

    @Autowired private OfferService offerService;
    @Autowired private CartService cartService;
    @Autowired private BookingService bookingService;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;

    private User carrier;
    private User client;
    private City city;
    private LocalDate day;

    @BeforeEach
    void setUp() {
        String key = UUID.randomUUID().toString().substring(0, 8);
        carrier = new User("Transporteur " + key, "taxi-" + key + "@atlas.test", "x", Role.SUPPLIER);
        carrier.setSupplierCategory(OfferType.TAXI_TRANSFER);
        carrier = userRepository.save(carrier);
        client = userRepository.save(new User("Client " + key, "cli-" + key + "@atlas.test", "x", Role.CLIENT));
        city = cityRepository.findByNameIgnoreCase("Marrakech").orElseGet(() -> cityRepository.save(new City("Marrakech", 31.63, -8.0)));
        day = LocalDate.now(BookingPricing.CASABLANCA_ZONE).plusDays(10);
    }

    private TaxiTransfer taxi(int fleet, Double roundTrip) {
        OfferRequest r = new OfferRequest();
        r.setType(OfferType.TAXI_TRANSFER);
        r.setTitle("Transfert test " + UUID.randomUUID().toString().substring(0, 6));
        r.setBasePrice(300.0);
        r.setRoundTripPrice(roundTrip);
        r.setCityId(city.getId());
        r.setSupplierId(carrier.getId());
        r.setActive(true);
        r.setAllowsPayOnArrival(true);
        r.setPickupLocation("Aéroport Marrakech-Menara");
        r.setDropoffLocation("Médina de Marrakech");
        r.setVehicleType("Berline");
        r.setFleetSize(fleet);
        r.setMaxPassengers(4);
        r.setTripMinutes(30);
        OfferRequest.AvailabilityInput p = new OfferRequest.AvailabilityInput();
        p.setStartAt(LocalDate.now(BookingPricing.CASABLANCA_ZONE).atStartOfDay());
        p.setEndAt(day.plusDays(20).atStartOfDay());
        p.setCapacity(fleet);
        r.setAvailabilities(new ArrayList<>(List.of(p)));
        return (TaxiTransfer) offerService.create(r);
    }

    private CartResponse add(TaxiTransfer t, LocalDateTime departure, LocalDateTime back, int passengers) {
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(t.getId());
        req.setQuantity(1);
        req.setTravelCriteria("{\"taxiTrip\":\"" + (back == null ? "oneway" : "round") + "\",\"taxiDeparture\":\"" + departure + "\""
                + (back == null ? "" : ",\"taxiReturn\":\"" + back + "\"") + ",\"taxiPassengers\":\"" + passengers + "\",\"flightNumber\":\"AT 401\"}");
        return cartService.addItem(client.getId(), req);
    }

    private BookingResponse book(TaxiTransfer t, LocalDateTime departure, LocalDateTime back, int passengers) {
        add(t, departure, back, passengers);
        return bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
    }

    @Test
    @DisplayName("Passagers : un véhicule par tranche de 4, prix par véhicule")
    void vehiclesFollowPassengers() {
        TaxiTransfer t = taxi(3, null);
        CartResponse cart = add(t, day.atTime(10, 0), null, 6);
        assertEquals(2, cart.getItems().get(0).getQuantity(), "6 passagers = 2 véhicules de 4 places");
        BookingResponse b = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        assertEquals(0, new BigDecimal("600.00").compareTo(b.total()), "2 × 300 MAD");
    }

    @Test
    @DisplayName("Aller-retour : prix dédié, sinon deux trajets")
    void roundTripPrice() {
        assertEquals(0, new BigDecimal("600.00").compareTo(book(taxi(2, null), day.atTime(10, 0), day.plusDays(2).atTime(15, 0), 2).total()));
        assertEquals(0, new BigDecimal("520.00").compareTo(book(taxi(2, 520.0), day.atTime(10, 0), day.plusDays(2).atTime(15, 0), 2).total()));
    }

    @Test
    @DisplayName("Flotte : un véhicule est occupé pendant le trajet seulement, puis libéré")
    void fleetIsOccupiedPerTrip() {
        TaxiTransfer t = taxi(1, null);
        book(t, day.atTime(10, 0), null, 2);                     // occupé de 10:00 à 10:30 + 30 min
        assertThrows(BusinessException.class, () -> add(t, day.atTime(10, 45), null, 1), "Véhicule encore occupé");
        assertTrue(add(t, day.atTime(11, 5), null, 1).getItems().get(0).isAvailable(), "Libre après le trajet et la marge");
        assertEquals(1, t.getAvailabilities().get(0).getCapacity(), "La capacité de la période n'est jamais décrémentée");
    }

    @Test
    @DisplayName("Groupe trop grand pour la flotte : refusé")
    void tooManyPassengers() {
        TaxiTransfer t = taxi(1, null);
        assertThrows(BusinessException.class, () -> add(t, day.atTime(10, 0), null, 5));
    }

    @Test
    @DisplayName("Aller-retour : prise en charge puis retour effectué ; courses du jour du retour")
    void roundTripReturnLeg() {
        TaxiTransfer t = taxi(2, null);
        LocalDateTime soon = LocalDateTime.now(BookingPricing.CASABLANCA_ZONE).plusMinutes(5).withSecond(0).withNano(0);
        BookingResponse b = book(t, soon, soon.plusDays(1), 2);
        assertThrows(BusinessException.class, () -> bookingService.returnVehicle(carrier.getId(), b.id()), "Pas de retour avant la prise en charge");
        assertTrue(bookingService.checkIn(carrier.getId(), b.id()).canReturn());
        assertNotNull(bookingService.returnVehicle(carrier.getId(), b.id()).returnedAt());

        LocalDate returnDay = soon.plusDays(1).toLocalDate();
        var filters = new BookingService.Filters(null, null, null, null, null, null, null, null, null, null, null, null, null, null, returnDay, returnDay);
        var page = bookingService.list(carrier.getId(), "supplier", filters, 0, 10, null);
        assertTrue(page.getContent().stream().anyMatch(s -> s.id().equals(b.id())), "Le retour compte dans les courses du jour du retour");
    }

    @Test
    @DisplayName("Réservation : résumé du transfert pour le transporteur")
    void transferSummary() {
        TaxiTransfer t = taxi(2, null);
        BookingResponse b = book(t, day.atTime(10, 0), day.plusDays(1).atTime(18, 0), 3);
        var page = bookingService.list(carrier.getId(), "supplier", new BookingService.Filters(null, null, null, null, null, null, null, null), 0, 10, null);
        var summary = page.getContent().stream().filter(s -> s.id().equals(b.id())).findFirst().orElseThrow();
        assertNotNull(summary.transfer());
        assertTrue(summary.transfer().roundTrip());
        assertEquals(3, summary.transfer().passengers());
        assertEquals("AT 401", summary.transfer().flightNumber());
        assertEquals(day.plusDays(1).atTime(18, 0), summary.transfer().returnAt());
    }
}
