package com.agence.voyage.booking;

import com.agence.voyage.dto.BookingResponse;
import com.agence.voyage.dto.BundleRequest;
import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ForbiddenException;
import com.agence.voyage.repository.CityRepository;
import com.agence.voyage.repository.UserRepository;
import com.agence.voyage.service.BookingPricing;
import com.agence.voyage.service.BookingService;
import com.agence.voyage.service.BundleService;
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
 * Agence : réservation au guichet au nom d'un client, packs limités aux offres à date fixe.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("Agence : guichet et packs")
class AgentCounterIntegrationTest {

    @Autowired private OfferService offerService;
    @Autowired private BookingService bookingService;
    @Autowired private BundleService bundleService;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;

    private User agent, client, guide, renter;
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
        renter = new User("Loueur " + key, "car-" + key + "@atlas.test", "x", Role.SUPPLIER);
        renter.setSupplierCategory(OfferType.CAR);
        renter = userRepository.save(renter);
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
        return new BookingService.CounterRequest(clientId, e.getId(), null, adults,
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
        BookingService.CounterRequest change = new BookingService.CounterRequest(client.getId(), e.getId(), null, 4,
                "{\"startDate\":\"" + departure.toString().substring(0, 16) + "\",\"adults\":4,\"participants\":4,\"travelers\":4}",
                null, null, null, null, null, null, first.id());
        BookingResponse second = bookingService.createForClient(agent.getId(), change);
        assertEquals(6, e.getAvailabilities().get(0).getCapacity(), "2 places rendues puis 4 prises");
        BookingResponse old = bookingService.get(agent.getId(), first.id());
        assertEquals(BookingStatus.CANCELLED, old.status());
        assertTrue(old.cancellationReason().contains(second.reference()));
        assertTrue(second.notes().contains(first.reference()));
    }

    @Test
    @DisplayName("Packs : tarif enfant = somme des prix enfant des prestations, même remise")
    void packChildPrice() {
        Excursion a = excursion(true), b = excursion(true);
        a.setChildPrice(300.0);
        Bundle bundle = new Bundle();
        bundle.setDiscountPercentage(10.0);
        bundle.setOffers(List.of(a, b));
        assertEquals(0, new BigDecimal("1080.00").compareTo(BookingPricing.bundle(bundle)), "(600 + 600) × 0,9");
        assertEquals(0, new BigDecimal("810.00").compareTo(BookingPricing.bundleChild(bundle)), "(300 + 600) × 0,9");
        assertEquals(0, new BigDecimal("2970.00").compareTo(BookingPricing.bundleTotal(bundle, 2, 1)));
        assertEquals(0, new BigDecimal("3300.00").compareTo(BookingPricing.bundleFull(bundle, 2, 1)), "Prix des fournisseurs : 2 × 1200 + 900");
        assertEquals(0, new BigDecimal("330.00").compareTo(BookingPricing.bundleDiscount(bundle, 2, 1)), "Remise financée par l'agence");
    }

    @Test
    @DisplayName("Packs : retrait par l'administration (motif obligatoire), pack retiré refusé au guichet, remise en vente")
    void adminWithdrawsPack() {
        User admin = userRepository.save(new User("Admin " + UUID.randomUUID().toString().substring(0, 6),
                "adm-" + UUID.randomUUID().toString().substring(0, 8) + "@atlas.test", "x", Role.ADMIN));
        Excursion a = excursion(true), b = excursion(true);
        BundleRequest r = new BundleRequest();
        r.setTitle("Pack retiré");
        r.setDiscountPercentage(10.0);
        r.setOfferIds(List.of(a.getId(), b.getId()));
        r.setCreatedById(agent.getId());
        Bundle pack = bundleService.create(r);

        assertThrows(BusinessException.class, () -> bundleService.moderate(pack.getId(), false, " ", admin.getId()), "Motif obligatoire");
        assertThrows(ForbiddenException.class, () -> bundleService.moderate(pack.getId(), false, "Remise", agent.getId()), "Réservé à l'admin");

        Bundle withdrawn = bundleService.moderate(pack.getId(), false, "Remise trop élevée", admin.getId());
        assertFalse(withdrawn.isActive());
        assertEquals("Remise trop élevée", withdrawn.getModerationReason());
        String day = departure.toString().substring(0, 16);
        String criteria = "{\"adults\":1,\"participants\":1,\"travelers\":1,\"offers\":{\"" + a.getId() + "\":{\"startDate\":\"" + day + "\",\"adults\":1,\"participants\":1},\""
                + b.getId() + "\":{\"startDate\":\"" + day + "\",\"adults\":1,\"participants\":1}}}";
        BusinessException refused = assertThrows(BusinessException.class, () -> bookingService.createForClient(agent.getId(),
                new BookingService.CounterRequest(client.getId(), null, pack.getId(), 1, criteria, null, null, null, null, null, null)));
        assertTrue(refused.getMessage().contains("n'est plus proposé"));

        assertTrue(bundleService.moderate(pack.getId(), true, null, admin.getId()).isActive());
    }

    @Test
    @DisplayName("Packs : seules les offres à date fixe (vols, excursions) sont acceptées")
    void packsOnlyFixedDateOffers() {
        Excursion e = excursion(true);
        OfferRequest car = new OfferRequest();
        car.setType(OfferType.CAR);
        car.setTitle("Voiture " + UUID.randomUUID().toString().substring(0, 6));
        car.setBasePrice(300.0);
        car.setCityId(city.getId());
        car.setSupplierId(renter.getId());
        car.setActive(true);
        car.setBrand("Dacia");
        car.setPickupLocation("Marrakech");
        car.setAvailabilities(new ArrayList<>());
        Offer carOffer = offerService.create(car);
        BundleRequest r = new BundleRequest();
        r.setTitle("Pack test");
        r.setDiscountPercentage(10.0);
        r.setOfferIds(List.of(e.getId(), carOffer.getId()));
        r.setCreatedById(agent.getId());
        assertThrows(BusinessException.class, () -> bundleService.create(r));
    }
}
