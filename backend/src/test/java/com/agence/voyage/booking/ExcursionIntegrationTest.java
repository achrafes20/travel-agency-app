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
 * Excursions : tarif adulte / enfant, places par départ, recherche par jour de départ, gestion des départs.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("Excursions : tarifs, places et départs")
class ExcursionIntegrationTest {

    @Autowired private OfferService offerService;
    @Autowired private CartService cartService;
    @Autowired private BookingService bookingService;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;

    private User guide;
    private User client;
    private City city;
    private LocalDateTime departure;

    @BeforeEach
    void setUp() {
        String key = UUID.randomUUID().toString().substring(0, 8);
        guide = new User("Guide " + key, "exc-" + key + "@atlas.test", "x", Role.SUPPLIER);
        guide.setSupplierCategory(OfferType.EXCURSION);
        guide = userRepository.save(guide);
        client = userRepository.save(new User("Client " + key, "cli-" + key + "@atlas.test", "x", Role.CLIENT));
        city = cityRepository.findByNameIgnoreCase("Marrakech").orElseGet(() -> cityRepository.save(new City("Marrakech", 31.63, -8.0)));
        departure = LocalDate.now(BookingPricing.CASABLANCA_ZONE).plusDays(10).atTime(7, 0);
    }

    private Excursion excursion(int places, Double childPrice) {
        OfferRequest r = new OfferRequest();
        r.setType(OfferType.EXCURSION);
        r.setTitle("Excursion test " + UUID.randomUUID().toString().substring(0, 6));
        r.setBasePrice(800.0);
        r.setChildPrice(childPrice);
        r.setCityId(city.getId());
        r.setSupplierId(guide.getId());
        r.setActive(true);
        r.setAllowsPayOnArrival(true);
        r.setDurationHours(8);
        r.setMeetingPoint("Place Jemaa el-Fna");
        r.setDifficulty("facile");
        OfferRequest.AvailabilityInput p = new OfferRequest.AvailabilityInput();
        p.setStartAt(departure);
        p.setEndAt(departure.plusHours(8));
        p.setCapacity(places);
        r.setAvailabilities(new ArrayList<>(List.of(p)));
        return (Excursion) offerService.create(r);
    }

    private CartResponse add(Excursion e, int adults, int children) {
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(e.getId());
        req.setQuantity(1);
        req.setTravelCriteria("{\"startDate\":\"" + departure.toString().substring(0, 16) + "\",\"adults\":" + adults + ",\"children\":" + children
                + ",\"participants\":" + (adults + children) + ",\"travelers\":" + (adults + children) + "}");
        return cartService.addItem(client.getId(), req);
    }

    @Test
    @DisplayName("Tarifs : adultes au prix de base, enfants au prix enfant ; une place par participant")
    void adultAndChildFares() {
        Excursion e = excursion(10, 400.0);
        assertEquals("FACILE", e.getDifficulty());
        CartResponse cart = add(e, 2, 1);
        assertEquals(3, cart.getItems().get(0).getQuantity());
        assertEquals(2000.0, cart.getItems().get(0).getLineTotal(), 0.001, "2 × 800 + 400");
        BookingResponse b = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        assertEquals(0, new BigDecimal("2000.00").compareTo(b.total()));
        assertEquals(7, e.getAvailabilities().get(0).getCapacity(), "3 places retirées sur 10");
    }

    @Test
    @DisplayName("Places : un groupe plus grand que les places restantes est refusé")
    void notEnoughPlaces() {
        Excursion e = excursion(3, null);
        assertThrows(BusinessException.class, () -> add(e, 4, 0));
    }

    @Test
    @DisplayName("Recherche : un départ le jour demandé avec assez de places")
    void searchByDepartureDay() {
        Excursion e = excursion(5, null);
        var day = departure.toLocalDate().atStartOfDay();
        var found = offerService.search(null, List.of(OfferType.EXCURSION), null, null, day, null, null, null, null, null, 4, null, 0, 50);
        assertTrue(found.getContent().stream().anyMatch(o -> o.getId().equals(e.getId())));
        var tooMany = offerService.search(null, List.of(OfferType.EXCURSION), null, null, day, null, null, null, null, null, 6, null, 0, 50);
        assertTrue(tooMany.getContent().stream().noneMatch(o -> o.getId().equals(e.getId())));
        var otherDay = offerService.search(null, List.of(OfferType.EXCURSION), null, null, day.plusDays(1), null, null, null, null, null, 1, null, 0, 50);
        assertTrue(otherDay.getContent().stream().noneMatch(o -> o.getId().equals(e.getId())));
    }

    @Test
    @DisplayName("Annuler un départ : réservations annulées avec le motif, places rendues puis départ fermé")
    void cancelDepartureWithParticipants() {
        Excursion e = excursion(10, null);
        add(e, 2, 1);
        BookingResponse b = bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        Long periodId = e.getAvailabilities().get(0).getId();
        assertThrows(BusinessException.class, () -> bookingService.cancelDeparture(guide.getId(), periodId, " "), "Motif obligatoire");

        var result = bookingService.cancelDeparture(guide.getId(), periodId, "Conditions météorologiques défavorables");
        assertEquals(1, result.bookings());
        assertEquals(3, result.participants());
        BookingResponse cancelled = bookingService.get(client.getId(), b.id());
        assertEquals(BookingStatus.CANCELLED, cancelled.status());
        assertTrue(cancelled.cancellationReason().contains("météorologiques"));
        assertEquals(0, e.getAvailabilities().get(0).getCapacity(), "Départ fermé après l'annulation");
    }

    @Test
    @DisplayName("Départs : ajout en série, places vendues conservées, suppression refusée s'il y a des participants")
    void departuresManagement() {
        Excursion e = excursion(10, null);
        LocalDate d1 = departure.toLocalDate().plusDays(7), d2 = d1.plusDays(1);
        var list = offerService.addDepartures(e.getId(), new OfferService.DeparturesRequest(List.of(d1, d2), "09:00", 15), guide.getId());
        assertEquals(3, list.size());
        assertEquals(d1.atTime(9, 0).plusHours(8), list.get(1).endAt(), "Fin = départ + durée");

        add(e, 2, 0);
        bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000001", null));
        Long first = list.get(0).id();
        assertThrows(BusinessException.class, () -> offerService.updateDeparture(e.getId(), first, new OfferService.DeparturePlacesRequest(1), guide.getId()));
        assertEquals(10, offerService.updateDeparture(e.getId(), first, new OfferService.DeparturePlacesRequest(12), guide.getId()).remaining(), "12 − 2 vendues");
        assertThrows(BusinessException.class, () -> offerService.deleteDeparture(e.getId(), first, guide.getId()));
        offerService.deleteDeparture(e.getId(), list.get(2).id(), guide.getId());
        assertEquals(2, offerService.departures(e.getId(), guide.getId()).size());
    }
}
