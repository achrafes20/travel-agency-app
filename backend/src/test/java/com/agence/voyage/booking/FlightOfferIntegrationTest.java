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
 * Vols : un siège et un billet par passager, bagages / escales, périodes conservées à la modification
 * et protection d'une période réservée.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("Vols : prix et sièges par passager, modification sans perte des réservations")
class FlightOfferIntegrationTest {

    @Autowired private OfferService offerService;
    @Autowired private CartService cartService;
    @Autowired private BookingService bookingService;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;

    private User airline;
    private User client;
    private City city;
    private LocalDateTime departure;

    @BeforeEach
    void setUp() {
        String key = UUID.randomUUID().toString().substring(0, 8);
        airline = new User("Compagnie " + key, "air-" + key + "@atlas.test", "x", Role.SUPPLIER);
        airline.setSupplierCategory(OfferType.FLIGHT);
        airline = userRepository.save(airline);
        client = userRepository.save(new User("Client " + key, "cli-" + key + "@atlas.test", "x", Role.CLIENT));
        city = cityRepository.findByNameIgnoreCase("Essaouira").orElseGet(() -> cityRepository.save(new City("Essaouira", 31.51, -9.77)));
        departure = LocalDate.now(BookingPricing.CASABLANCA_ZONE).plusDays(10).atTime(9, 30);
    }

    private OfferRequest.AvailabilityInput leg(Long id, LocalDateTime from, LocalDateTime to, int seats) {
        OfferRequest.AvailabilityInput p = new OfferRequest.AvailabilityInput();
        p.setId(id);
        p.setStartAt(from);
        p.setEndAt(to);
        p.setCapacity(seats);
        return p;
    }

    private OfferRequest flight(List<OfferRequest.AvailabilityInput> periods) {
        OfferRequest r = new OfferRequest();
        r.setType(OfferType.FLIGHT);
        r.setTitle("Vol test " + UUID.randomUUID().toString().substring(0, 6));
        r.setBasePrice(500.0);
        r.setCityId(city.getId());
        r.setSupplierId(airline.getId());
        r.setActive(true);
        r.setAllowsPayOnArrival(true);
        r.setAirline("Atlas Air");
        r.setFlightNumber("AA-100");
        r.setDepartureAirport("Casablanca (CMN)");
        r.setArrivalAirport("Essaouira (ESU)");
        r.setDepartureDateTime(departure);
        r.setArrivalDateTime(departure.plusMinutes(55));
        r.setRoundTrip(false);
        r.setCabinClass("ECONOMY");
        r.setStops(0);
        r.setBaggageAllowance("1 bagage en soute 23 kg");
        r.setAvailabilities(new ArrayList<>(periods));
        return r;
    }

    private CartResponse addPassengers(Flight f, int passengers) {
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(f.getId());
        req.setQuantity(1);
        req.setTravelCriteria("{\"startDate\":\"" + departure.toLocalDate() + "\",\"trip\":\"oneway\",\"cabinClass\":\"ECONOMY\",\"passengers\":" + passengers + "}");
        return cartService.addItem(client.getId(), req);
    }

    @Test
    @DisplayName("Panier et réservation : 3 passagers = 3 billets et 3 sièges")
    void passengersDriveQuantityPriceAndSeats() {
        Flight f = (Flight) offerService.create(flight(List.of(leg(null, departure, departure.plusMinutes(55), 10))));
        assertEquals("1 bagage en soute 23 kg", f.getBaggageAllowance());
        assertEquals(0, f.getStops());

        CartResponse cart = addPassengers(f, 3);
        assertEquals(3, cart.getItems().get(0).getQuantity(), "La quantité suit le nombre de passagers");

        BookingResponse b = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        assertEquals(0, new BigDecimal("1500.00").compareTo(b.total()), "3 × 500 MAD");
        assertEquals(7, f.getAvailabilities().get(0).getCapacity(), "3 sièges retirés sur 10");
    }

    @Test
    @DisplayName("Modification : la période réservée garde son identifiant ; la supprimer est refusé")
    void bookedPeriodIsKeptAndProtected() {
        Flight f = (Flight) offerService.create(flight(List.of(leg(null, departure, departure.plusMinutes(55), 10))));
        Long periodId = f.getAvailabilities().get(0).getId();
        addPassengers(f, 2);
        bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));

        Flight updated = (Flight) offerService.update(f.getId(), flight(List.of(leg(periodId, departure, departure.plusMinutes(55), 20))));
        assertEquals(periodId, updated.getAvailabilities().get(0).getId(), "Même période, réservations conservées");
        assertEquals(20, updated.getAvailabilities().get(0).getCapacity());

        OfferRequest withoutPeriod = flight(List.of(leg(null, departure, departure.plusMinutes(55), 20)));
        assertThrows(BusinessException.class, () -> offerService.update(f.getId(), withoutPeriod), "Une période réservée ne peut pas disparaître");
    }

    @Test
    @DisplayName("Validation : nombre d'escales borné")
    void stopsAreValidated() {
        OfferRequest r = flight(List.of(leg(null, departure, departure.plusMinutes(55), 10)));
        r.setStops(7);
        assertThrows(BusinessException.class, () -> offerService.create(r));
    }

    private CartResponse addParty(Flight f, int adults, int children, int infants) {
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(f.getId());
        req.setQuantity(1);
        req.setTravelCriteria("{\"startDate\":\"" + departure.toLocalDate() + "\",\"trip\":\"oneway\",\"cabinClass\":\"ECONOMY\",\"adults\":" + adults
                + ",\"children\":" + children + ",\"infants\":" + infants + ",\"passengers\":" + (adults + children) + "}");
        return cartService.addItem(client.getId(), req);
    }

    @Test
    @DisplayName("Tarifs : enfant au prix enfant, bébé au prix bébé sans siège")
    void childAndInfantFares() {
        OfferRequest r = flight(List.of(leg(null, departure, departure.plusMinutes(55), 10)));
        r.setChildPrice(300.0);
        r.setInfantPrice(50.0);
        Flight f = (Flight) offerService.create(r);

        CartResponse cart = addParty(f, 2, 1, 1);
        assertEquals(3, cart.getItems().get(0).getQuantity(), "2 adultes + 1 enfant = 3 sièges ; le bébé n'en occupe pas");
        assertEquals(1350.0, cart.getItems().get(0).getLineTotal(), 0.001, "2 × 500 + 300 + 50");

        BookingResponse b = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        assertEquals(0, new BigDecimal("1350.00").compareTo(b.total()));
        assertEquals(7, f.getAvailabilities().get(0).getCapacity(), "3 sièges retirés");
    }

    @Test
    @DisplayName("Tarifs : un bébé au plus par adulte")
    void infantsNeedAnAdultEach() {
        Flight f = (Flight) offerService.create(flight(List.of(leg(null, departure, departure.plusMinutes(55), 10))));
        assertThrows(BusinessException.class, () -> addParty(f, 1, 0, 2));
    }

    @Test
    @DisplayName("Annulation : une offre non annulable refuse l'annulation du client")
    void nonRefundableOfferCannotBeCancelledByClient() {
        OfferRequest r = flight(List.of(leg(null, departure, departure.plusMinutes(55), 10)));
        r.setFreeCancellationHours(-1);
        Flight f = (Flight) offerService.create(r);
        addPassengers(f, 1);
        BookingResponse b = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        assertEquals(-1, b.cancellationHours());
        assertFalse(b.canCancel());
        assertThrows(BusinessException.class, () -> bookingService.cancel(client.getId(), b.id(), null));
    }

    @Test
    @DisplayName("Changement d'horaire : le client peut accepter, ou annuler sans frais même hors délai")
    void scheduleChangeLetsClientAcceptOrCancel() {
        OfferRequest r = flight(List.of(leg(null, departure, departure.plusMinutes(55), 10)));
        r.setFreeCancellationHours(720);
        Flight f = (Flight) offerService.create(r);
        addPassengers(f, 1);
        BookingResponse b = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        assertFalse(b.canCancel(), "Délai de 30 jours déjà dépassé");

        Long periodId = f.getAvailabilities().get(0).getId();
        OfferRequest moved = flight(List.of(leg(periodId, departure.plusHours(2), departure.plusHours(2).plusMinutes(55), 9)));
        moved.setFreeCancellationHours(720);
        moved.setDepartureDateTime(departure.plusHours(2));
        moved.setArrivalDateTime(departure.plusHours(2).plusMinutes(55));
        offerService.update(f.getId(), moved, airline.getId());

        BookingResponse changed = bookingService.get(client.getId(), b.id());
        assertNotNull(changed.scheduleChangedAt(), "La réservation signale le changement d'horaire");
        assertTrue(changed.canCancel(), "Annulation sans frais possible après le changement");
        assertEquals(departure.plusHours(2), changed.serviceStartAt(), "La réservation suit le nouvel horaire du vol");

        BookingResponse accepted = bookingService.acceptScheduleChange(client.getId(), b.id());
        assertNull(accepted.scheduleChangedAt());
        assertFalse(accepted.canCancel(), "Après acceptation, les conditions normales s'appliquent");
    }
}
