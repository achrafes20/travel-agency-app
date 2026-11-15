package com.agence.voyage.booking;

import com.agence.voyage.dto.CartItemRequest;
import com.agence.voyage.dto.CreateBookingRequest;
import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.dto.OfferSearchResponse;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.InsufficientCapacityException;
import com.agence.voyage.repository.CityRepository;
import com.agence.voyage.repository.UserRepository;
import com.agence.voyage.service.BookingPricing;
import com.agence.voyage.service.BookingService;
import com.agence.voyage.service.CartService;
import com.agence.voyage.service.HotelRoomTypeService;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Inventaire hôtelier tel que le gère l'assistant fournisseur : chambres et périodes par chambre,
 * règles de validation, recherche tenant compte des voyageurs et des réservations existantes,
 * protection des nuits réservées.
 */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
@DisplayName("Inventaire hôtelier : assistant fournisseur, recherche avec occupation réelle et protections")
class HotelInventoryIntegrationTest {

    @Autowired private OfferService offerService;
    @Autowired private HotelRoomTypeService roomTypeService;
    @Autowired private CartService cartService;
    @Autowired private BookingService bookingService;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;

    private User supplier;
    private User client;
    private City city;
    private LocalDate d0;

    @BeforeEach
    void setUp() {
        String key = UUID.randomUUID().toString().substring(0, 8);
        supplier = userRepository.save(new User("Fournisseur " + key, "sup-" + key + "@atlas.test", "x", Role.SUPPLIER));
        client = userRepository.save(new User("Client " + key, "cli-" + key + "@atlas.test", "x", Role.CLIENT));
        city = cityRepository.findByNameIgnoreCase("Essaouira").orElseGet(() -> cityRepository.save(new City("Essaouira", 31.51, -9.77)));
        d0 = LocalDate.now(BookingPricing.CASABLANCA_ZONE).plusDays(5);
    }

    /* ------------------------------------------------------------ fabrique (format de l'assistant) */

    private OfferRequest.AvailabilityInput period(LocalDate from, LocalDate to, int capacity, BigDecimal seasonPrice, Integer minStay) {
        OfferRequest.AvailabilityInput p = new OfferRequest.AvailabilityInput();
        p.setStartAt(from.atStartOfDay());
        p.setEndAt(to.atStartOfDay());
        p.setCapacity(capacity);
        p.setCustomPricePerNight(seasonPrice);
        p.setMinStayNights(minStay);
        return p;
    }

    private OfferRequest.RoomTypeInput room(String name, int price, int total, int adults, int children, List<OfferRequest.AvailabilityInput> periods) {
        OfferRequest.RoomTypeInput r = new OfferRequest.RoomTypeInput();
        r.setName(name);
        r.setPricePerNight(BigDecimal.valueOf(price));
        r.setTotalRooms(total);
        r.setMaxAdults(adults);
        r.setMaxChildren(children);
        r.setMealPlan(MealPlan.BREAKFAST_INCLUDED);
        r.setAvailabilities(new ArrayList<>(periods));
        return r;
    }

    private OfferRequest hotel(List<OfferRequest.RoomTypeInput> rooms) {
        OfferRequest r = new OfferRequest();
        r.setType(OfferType.HOTEL);
        r.setTitle("Hôtel inventaire " + UUID.randomUUID().toString().substring(0, 6));
        r.setBasePrice(1.0);
        r.setStars(4);
        r.setCityId(city.getId());
        r.setSupplierId(supplier.getId());
        r.setActive(true);
        r.setAllowsPayOnArrival(true);
        r.setCheckInTime("14:00");
        r.setCheckOutTime("12:00");
        r.setRoomTypes(new ArrayList<>(rooms));
        return r;
    }

    private boolean found(Hotel h, LocalDate from, LocalDate to, Integer adults, Integer children, Integer rooms) {
        OfferSearchResponse res = offerService.search(null, List.of(OfferType.HOTEL), null, null,
                from.atTime(14, 0), to.atTime(12, 0), adults, children, rooms, null, 0, 100);
        return res.getContent().stream().anyMatch(o -> o.getId().equals(h.getId()));
    }

    private void book(Hotel h, HotelRoomType rt, LocalDate in, LocalDate out, int rooms) {
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(h.getId());
        req.setRoomTypeId(rt.getId());
        req.setCheckInDate(in);
        req.setCheckOutDate(out);
        req.setRooms(rooms);
        req.setQuantity(rooms);
        cartService.addItem(client.getId(), req);
        bookingService.createFromCart(client.getId(), new CreateBookingRequest(PaymentMethod.PAY_ON_ARRIVAL, "+212600000000", "test"));
    }

    /* ------------------------------------------------------------ tests */

    @Test
    @DisplayName("Création : chaque chambre porte ses périodes, prix de saison et séjour minimum")
    void createKeepsPeriodsPerRoomWithSeasonPriceAndMinStay() {
        Hotel h = (Hotel) offerService.create(hotel(List.of(
                room("Double", 800, 3, 2, 1, List.of(period(d0, d0.plusDays(20), 3, null, 1),
                        period(d0.plusDays(20), d0.plusDays(40), 2, new BigDecimal("1200"), 2))))));
        HotelRoomType rt = h.getRoomTypes().get(0);

        assertEquals(2, rt.getAvailabilities().size());
        assertTrue(h.getAvailabilities().containsAll(rt.getAvailabilities()), "Les périodes restent rattachées à l'établissement");
        assertEquals(new BigDecimal("2400.00"), roomTypeService.quoteStay(rt.getId(), d0.plusDays(22), d0.plusDays(24), 1, 1, 0).totalPrice(), "2 nuits au prix de saison 1200");
        assertEquals(new BigDecimal("1600.00"), roomTypeService.quoteStay(rt.getId(), d0.plusDays(2), d0.plusDays(4), 1, 1, 0).totalPrice(), "2 nuits au prix standard 800");
        assertThrows(BusinessException.class, () -> roomTypeService.quoteStay(rt.getId(), d0.plusDays(22), d0.plusDays(23), 1, 1, 0),
                "Séjour minimum de 2 nuits");
        assertEquals(3, h.getStock(), "Stock indicatif = chambres des types actifs");
    }

    @Test
    @DisplayName("Validation : prix nul, chevauchement, capacité supérieure au nombre de chambres, heure invalide")
    void invalidInventoryIsRejectedWithClearMessages() {
        assertThrows(BusinessException.class, () -> offerService.create(hotel(List.of(room("Zéro", 0, 2, 2, 0, List.of(period(d0, d0.plusDays(5), 2, null, 1)))))));
        assertThrows(BusinessException.class, () -> offerService.create(hotel(List.of(room("Chevauche", 500, 2, 2, 0,
                List.of(period(d0, d0.plusDays(10), 2, null, 1), period(d0.plusDays(5), d0.plusDays(15), 2, null, 1)))))));
        assertThrows(BusinessException.class, () -> offerService.create(hotel(List.of(room("Trop", 500, 2, 2, 0, List.of(period(d0, d0.plusDays(5), 5, null, 1)))))));
        OfferRequest badTime = hotel(List.of(room("Heure", 500, 2, 2, 0, List.of(period(d0, d0.plusDays(5), 2, null, 1)))));
        badTime.setCheckInTime("14h");
        BusinessException ex = assertThrows(BusinessException.class, () -> offerService.create(badTime));
        assertTrue(ex.getMessage().contains("HH:mm"));
    }

    @Test
    @DisplayName("Modification : les périodes existantes sont conservées, une chambre retirée est supprimée")
    void updateKeepsExistingPeriodsAndRemovesDroppedRoom() {
        Hotel h = (Hotel) offerService.create(hotel(List.of(
                room("Double", 800, 3, 2, 0, List.of(period(d0, d0.plusDays(30), 3, null, 1))),
                room("Suite", 1500, 1, 4, 2, List.of(period(d0, d0.plusDays(30), 1, null, 1))))));
        HotelRoomType dbl = h.getRoomTypes().stream().filter(r -> r.getName().equals("Double")).findFirst().orElseThrow();
        Long periodId = dbl.getAvailabilities().get(0).getId();

        OfferRequest.AvailabilityInput same = period(d0, d0.plusDays(30), 2, new BigDecimal("900"), 1);
        same.setId(periodId);
        OfferRequest.RoomTypeInput keep = room("Double", 800, 3, 2, 0, List.of(same));
        keep.setId(dbl.getId());
        Hotel updated = (Hotel) offerService.update(h.getId(), hotel(List.of(keep)));

        assertEquals(1, updated.getRoomTypes().size(), "La suite retirée (non réservée) est supprimée");
        OfferAvailability kept = updated.getRoomTypes().get(0).getAvailabilities().get(0);
        assertEquals(periodId, kept.getId(), "La période garde son identité");
        assertEquals(2, kept.getCapacity());
        assertEquals(0, new BigDecimal("900").compareTo(kept.getCustomPricePerNight()));
    }

    @Test
    @DisplayName("Recherche : voyageurs par chambre, dates hors période et occupation réelle")
    void searchUsesGuestsPeriodsAndRealOccupancy() {
        Hotel h = (Hotel) offerService.create(hotel(List.of(room("Unique", 500, 1, 2, 1, List.of(period(d0, d0.plusDays(30), 1, null, 1))))));
        HotelRoomType rt = h.getRoomTypes().get(0);

        assertTrue(found(h, d0.plusDays(2), d0.plusDays(4), 2, 1, 1));
        assertFalse(found(h, d0.plusDays(2), d0.plusDays(4), 3, 0, 1), "3 adultes ne tiennent pas dans 1 chambre de 2");
        assertFalse(found(h, d0.plusDays(2), d0.plusDays(4), 2, 0, 2), "Une seule chambre existe");
        assertFalse(found(h, d0.plusDays(60), d0.plusDays(62), 1, 0, 1), "Hors période");

        book(h, rt, d0.plusDays(2), d0.plusDays(4), 1);
        assertFalse(found(h, d0.plusDays(3), d0.plusDays(5), 1, 0, 1), "Nuit déjà réservée : hôtel complet");
        assertTrue(found(h, d0.plusDays(10), d0.plusDays(12), 1, 0, 1), "Autres dates toujours disponibles");
        assertThrows(InsufficientCapacityException.class, () -> roomTypeService.quoteStay(rt.getId(), d0.plusDays(2), d0.plusDays(3), 1, 1, 0));
    }

    @Test
    @DisplayName("Protection : période réservée non supprimable, chambre réservée désactivée, capacité non réductible sous l'occupation")
    void bookedNightsAreProtected() {
        Hotel h = (Hotel) offerService.create(hotel(List.of(room("Double", 800, 2, 2, 0, List.of(period(d0, d0.plusDays(30), 2, null, 1))))));
        HotelRoomType rt = h.getRoomTypes().get(0);
        book(h, rt, d0.plusDays(2), d0.plusDays(4), 2);

        OfferRequest.RoomTypeInput noPeriod = room("Double", 800, 2, 2, 0, List.of());
        noPeriod.setId(rt.getId());
        noPeriod.setAvailabilities(List.of());
        assertThrows(BusinessException.class, () -> offerService.update(h.getId(), hotel(List.of(noPeriod))), "Période réservée non supprimable");

        OfferRequest.AvailabilityInput reduced = period(d0, d0.plusDays(30), 1, null, 1);
        reduced.setId(rt.getAvailabilities().get(0).getId());
        OfferRequest.RoomTypeInput lower = room("Double", 800, 2, 2, 0, List.of(reduced));
        lower.setId(rt.getId());
        assertThrows(BusinessException.class, () -> offerService.update(h.getId(), hotel(List.of(lower))), "2 chambres déjà réservées");

        OfferRequest.RoomTypeInput other = room("Autre", 900, 1, 2, 0, List.of(period(d0, d0.plusDays(30), 1, null, 1)));
        Hotel updated = (Hotel) offerService.update(h.getId(), hotel(List.of(other)));
        HotelRoomType old = updated.getRoomTypes().stream().filter(r -> r.getId().equals(rt.getId())).findFirst().orElseThrow();
        assertFalse(old.getActive(), "Une chambre réservée retirée est désactivée, pas supprimée");
    }

    @Test
    @DisplayName("Panier : une chambre d'un autre hôtel est refusée ; l'ancien code BREAKFAST est accepté")
    void cartRejectsForeignRoomAndLegacyMealCodeIsAccepted() {
        Hotel a = (Hotel) offerService.create(hotel(List.of(room("A", 500, 2, 2, 0, List.of(period(d0, d0.plusDays(30), 2, null, 1))))));
        Hotel b = (Hotel) offerService.create(hotel(List.of(room("B", 300, 2, 2, 0, List.of(period(d0, d0.plusDays(30), 2, null, 1))))));
        CartItemRequest req = new CartItemRequest();
        req.setOfferId(a.getId());
        req.setRoomTypeId(b.getRoomTypes().get(0).getId());
        req.setCheckInDate(d0.plusDays(1));
        req.setCheckOutDate(d0.plusDays(2));
        req.setRooms(1);
        BusinessException ex = assertThrows(BusinessException.class, () -> cartService.addItem(client.getId(), req));
        assertTrue(ex.getMessage().contains("n'appartient pas"));

        assertEquals(MealPlan.BREAKFAST_INCLUDED, MealPlan.fromJson("BREAKFAST"));
    }
}
