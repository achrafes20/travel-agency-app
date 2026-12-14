package com.agence.voyage.booking;

import com.agence.voyage.dto.BookingResponse;
import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ForbiddenException;
import com.agence.voyage.repository.CityRepository;
import com.agence.voyage.repository.UserRepository;
import com.agence.voyage.service.BookingPricing;
import com.agence.voyage.service.BookingService;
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
 * Agence : réservation au guichet au nom d'un client.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("Agence : guichet")
class AgentCounterIntegrationTest {

    @Autowired private OfferService offerService;
    @Autowired private BookingService bookingService;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;

    private User agent, client, guide;
    private City city;
    private LocalDateTime departure;

    @BeforeEach
    void setUp() {
        String key = UUID.randomUUID().toString().substring(0, 8);
        agent = userRepository.save(new User("Agent " + key, "agent-" + key + "@atlas.test", "x", Role.AGENT));
        client = userRepository.save(new User("Client " + key, "cli-" + key + "@atlas.test", "x", Role.CLIENT));
        guide = new User("Guide " + key, "exc-" + key + "@atlas.test", "x", Role.SUPPLIER);
        guide.setSupplierCategory(OfferType.EXCURSION);
        guide = userRepository.save(guide);
        city = cityRepository.findByNameIgnoreCase("Marrakech").orElseGet(() -> cityRepository.save(new City("Marrakech", 31.63, -8.0)));
        departure = LocalDate.now(BookingPricing.CASABLANCA_ZONE).plusDays(10).atTime(7, 0);
    }

    private Excursion excursion(boolean payOnArrival) {
        OfferRequest r = new OfferRequest();
        r.setType(OfferType.EXCURSION);
        r.setTitle("Excursion " + UUID.randomUUID().toString().substring(0, 6));
        r.setBasePrice(600.0);
        r.setCityId(city.getId());
        r.setSupplierId(guide.getId());
        r.setActive(true);
        r.setAllowsPayOnArrival(payOnArrival);
        r.setDurationHours(6);
        OfferRequest.AvailabilityInput p = new OfferRequest.AvailabilityInput();
        p.setStartAt(departure);
        p.setEndAt(departure.plusHours(6));
        p.setCapacity(10);
        r.setAvailabilities(new ArrayList<>(List.of(p)));
        return (Excursion) offerService.create(r);
    }

    private BookingService.CounterRequest counter(Long clientId, Excursion e, int adults) {
        return new BookingService.CounterRequest(clientId, e.getId(), adults,
                "{\"startDate\":\"" + departure.toString().substring(0, 16) + "\",\"adults\":" + adults + ",\"participants\":" + adults + ",\"travelers\":" + adults + "}",
                null, null, null, null, null, "client au guichet");
    }

    @Test
    @DisplayName("Guichet : réservation confirmée au nom du client, paiement au guichet même si l'offre ne l'accepte pas en ligne")
    void counterBookingForClient() {
        Excursion e = excursion(false);
        BookingResponse b = bookingService.createForClient(agent.getId(), counter(client.getId(), e, 2));
        assertEquals(BookingStatus.CONFIRMED, b.status());
        assertEquals(PaymentMethod.PAY_ON_ARRIVAL, b.paymentMethod());
        assertEquals(0, new BigDecimal("1200.00").compareTo(b.total()));
        assertTrue(b.notes().contains("guichet"));
        assertEquals(8, e.getAvailabilities().get(0).getCapacity());
        assertEquals(b.id(), bookingService.get(client.getId(), b.id()).id(), "Visible dans l'espace du client");
    }

    @Test
    @DisplayName("Guichet : réservé aux agents, et pour un compte client uniquement")
    void counterRules() {
        Excursion e = excursion(true);
        assertThrows(ForbiddenException.class, () -> bookingService.createForClient(client.getId(), counter(client.getId(), e, 1)));
        assertThrows(BusinessException.class, () -> bookingService.createForClient(agent.getId(), counter(guide.getId(), e, 1)));
    }

    @Test
    @DisplayName("Modification au guichet : l'ancienne réservation est annulée et ses places rendues")
    void modifyAtCounter() {
        Excursion e = excursion(true);
        BookingResponse first = bookingService.createForClient(agent.getId(), counter(client.getId(), e, 2));
        assertEquals(8, e.getAvailabilities().get(0).getCapacity());
        BookingService.CounterRequest change = new BookingService.CounterRequest(client.getId(), e.getId(), 4,
                "{\"startDate\":\"" + departure.toString().substring(0, 16) + "\",\"adults\":4,\"participants\":4,\"travelers\":4}",
                null, null, null, null, null, null, first.id());
        BookingResponse second = bookingService.createForClient(agent.getId(), change);
        assertEquals(6, e.getAvailabilities().get(0).getCapacity(), "2 places rendues puis 4 prises");
        BookingResponse old = bookingService.get(agent.getId(), first.id());
        assertEquals(BookingStatus.CANCELLED, old.status());
        assertTrue(old.cancellationReason().contains(second.reference()));
        assertTrue(second.notes().contains(first.reference()));
    }
}
