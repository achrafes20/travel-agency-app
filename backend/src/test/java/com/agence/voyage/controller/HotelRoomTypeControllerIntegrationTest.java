package com.agence.voyage.controller;

import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.dto.OfferResponse;
import com.agence.voyage.entity.*;
import com.agence.voyage.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
@DisplayName("Tests d'intégration Étape C : Formulaire et API Fournisseur pour Établissement et Types de Chambre")
class HotelRoomTypeControllerIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private CityRepository cityRepository;
    @Autowired private OfferRepository offerRepository;
    @Autowired private HotelRoomTypeRepository roomTypeRepository;
    @Autowired private OfferAvailabilityRepository availabilityRepository;

    private User supplier;
    private User otherSupplier;
    private City city;

    @BeforeEach
    void setUp() {
        city = cityRepository.save(new City("Essaouira " + UUID.randomUUID(), 31.51, -9.77));
        supplier = userRepository.save(new User("Fournisseur Hôtelier", "hotelier_" + UUID.randomUUID() + "@test.ma", "hash", Role.SUPPLIER));
        otherSupplier = userRepository.save(new User("Autre Fournisseur", "autre_" + UUID.randomUUID() + "@test.ma", "hash", Role.SUPPLIER));
    }

    @Test
    @WithMockUser(username = "hotelier", roles = "SUPPLIER")
    @DisplayName("C-1 : Création d'un hôtel parent avec 2 types de chambre enfants synchronise le base_price")
    void testCreateHotelWithRoomTypesSyncsBasePrice() throws Exception {
        OfferRequest req = new OfferRequest();
        req.setType(OfferType.HOTEL);
        req.setTitle("Riad Mogador Prestige");
        req.setDescription("Magnifique riad avec patio et terrasse");
        req.setCityId(city.getId());
        req.setSupplierId(supplier.getId());
        req.setStars(5);
        req.setAddress("14 Rue de la Skala, Essaouira");
        req.setCheckInTime("15:00");
        req.setCheckOutTime("11:00");
        req.setCancellationPolicy("Annulation sans frais jusqu'à 48h.");
        req.setChildPolicy("Enfants acceptés dès 2 ans.");
        req.setHotelAmenities(Set.of(HotelAmenity.WIFI, HotelAmenity.SWIMMING_POOL, HotelAmenity.SPA));
        req.setBasePrice(1500.0);

        // Chambre 1 : Suite Junior (1 200 MAD)
        OfferRequest.RoomTypeInput r1 = new OfferRequest.RoomTypeInput();
        r1.setName("Suite Junior");
        r1.setDescription("Vue patio");
        r1.setMaxAdults(2);
        r1.setMaxChildren(1);
        r1.setTotalRooms(4);
        r1.setPricePerNight(BigDecimal.valueOf(1200.0));
        r1.setMealPlan(MealPlan.BREAKFAST_INCLUDED);
        r1.setRoomSizeSqm(32);
        r1.setBedType("1 lit Queen");
        r1.setAmenities(Set.of(RoomAmenity.AIR_CONDITIONING, RoomAmenity.WIFI, RoomAmenity.SAFE));

        // Chambre 2 : Suite Royale (2 400 MAD)
        OfferRequest.RoomTypeInput r2 = new OfferRequest.RoomTypeInput();
        r2.setName("Suite Royale");
        r2.setDescription("Vue mer imprenable");
        r2.setMaxAdults(3);
        r2.setMaxChildren(2);
        r2.setTotalRooms(2);
        r2.setPricePerNight(BigDecimal.valueOf(2400.0));
        r2.setMealPlan(MealPlan.HALF_BOARD);
        r2.setRoomSizeSqm(55);
        r2.setBedType("1 lit King + 1 canapé lit");
        r2.setAmenities(Set.of(RoomAmenity.SEA_VIEW, RoomAmenity.BALCONY, RoomAmenity.MINIBAR));

        req.setRoomTypes(List.of(r1, r2));

        String json = objectMapper.writeValueAsString(req);

        // Appel POST /api/offers
        // Simuler le principal avec l'id du fournisseur
        var mvcResult = mockMvc.perform(post("/api/offers")
                .contentType(MediaType.APPLICATION_JSON)
                .content(json)
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(
                        new com.agence.voyage.security.AppUserDetails(supplier)
                )))
                .andExpect(status().isCreated())
                .andReturn();

        OfferResponse resp = objectMapper.readValue(mvcResult.getResponse().getContentAsString(), OfferResponse.class);
        assertNotNull(resp.getId());
        assertEquals("Riad Mogador Prestige", resp.getTitle());
        assertEquals(5, resp.getStars());
        assertEquals("15:00", resp.getCheckInTime());
        assertEquals("11:00", resp.getCheckOutTime());
        assertEquals(2, resp.getRoomTypes().size());

        // Le base_price doit être synchronisé avec le MIN des types de chambre : 1 200.00 MAD
        assertEquals(1200.0, resp.getBasePrice(), 0.01, "Le basePrice doit correspondre au prix de la chambre la moins chère (1 200 MAD)");

        Hotel saved = (Hotel) offerRepository.findById(resp.getId()).orElseThrow();
        assertEquals(2, saved.getRoomTypes().size());
        assertEquals(1200.0, saved.getBasePrice(), 0.01);
    }

    @Test
    @DisplayName("C-2 : Ajout, modification, toggle et contrôle d'accès sur /api/offers/{hotelId}/room-types")
    void testRoomTypeCrudAndAccessControl() throws Exception {
        // Créer l'hôtel
        Hotel hotel = new Hotel();
        hotel.setTitle("Hôtel Soleil");
        hotel.setSupplier(supplier);
        hotel.setCity(city);
        hotel.setBasePrice(1000.0);
        hotel.setStars(4);
        hotel.setActive(true);
        hotel = offerRepository.saveAndFlush(hotel);

        // Ajouter une première chambre
        HotelRoomType r1 = new HotelRoomType();
        r1.setHotel(hotel);
        r1.setName("Chambre Confort");
        r1.setPricePerNight(BigDecimal.valueOf(1000.0));
        r1.setTotalRooms(5);
        r1.setActive(true);
        r1 = roomTypeRepository.saveAndFlush(r1);
        hotel.getRoomTypes().add(r1);
        hotel.syncBasePrice();
        offerRepository.saveAndFlush(hotel);

        // 1. Autre fournisseur tente d'ajouter un type de chambre sur l'hôtel de 'supplier' -> 403 Forbidden
        OfferRequest.RoomTypeInput newRoom = new OfferRequest.RoomTypeInput();
        newRoom.setName("Chambre Pirate");
        newRoom.setPricePerNight(BigDecimal.valueOf(500.0));
        newRoom.setTotalRooms(2);
        newRoom.setMaxAdults(2);

        mockMvc.perform(post("/api/offers/" + hotel.getId() + "/room-types")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(newRoom))
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(
                        new com.agence.voyage.security.AppUserDetails(otherSupplier)
                )))
                .andExpect(status().isForbidden());

        // 2. Le propriétaire légitime ajoute la chambre -> 201 Created
        newRoom.setName("Chambre Éco");
        newRoom.setPricePerNight(BigDecimal.valueOf(700.0));
        mockMvc.perform(post("/api/offers/" + hotel.getId() + "/room-types")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(newRoom))
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(
                        new com.agence.voyage.security.AppUserDetails(supplier)
                )))
                .andExpect(status().isCreated());

        // Vérifier que le basePrice de l'hôtel est descendu à 700 MAD
        Hotel reloaded = (Hotel) offerRepository.findById(hotel.getId()).orElseThrow();
        assertEquals(700.0, reloaded.getBasePrice(), 0.01);
        assertEquals(2, reloaded.getRoomTypes().size());

        HotelRoomType eco = reloaded.getRoomTypes().stream().filter(r -> r.getName().equals("Chambre Éco")).findFirst().orElseThrow();

        // 3. Désactiver Chambre Éco via PATCH /api/room-types/{id}/toggle
        mockMvc.perform(patch("/api/room-types/" + eco.getId() + "/toggle")
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(
                        new com.agence.voyage.security.AppUserDetails(supplier)
                )))
                .andExpect(status().isOk());

        // Le prix de base doit remonter à 1 000 MAD (prix de Chambre Confort, seule chambre active restante)
        reloaded = (Hotel) offerRepository.findById(hotel.getId()).orElseThrow();
        assertEquals(1000.0, reloaded.getBasePrice(), 0.01, "Après désactivation du type éco, base_price remonte à 1 000 MAD");

        // 4. Ajouter une période avec capacité > totalRooms -> 400 Bad Request
        OfferRequest.AvailabilityInput badPeriod = new OfferRequest.AvailabilityInput();
        badPeriod.setStartAt(LocalDateTime.now().plusDays(1));
        badPeriod.setEndAt(LocalDateTime.now().plusDays(10));
        badPeriod.setCapacity(99); // totalRooms est 2

        mockMvc.perform(post("/api/room-types/" + eco.getId() + "/periods")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(badPeriod))
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(
                        new com.agence.voyage.security.AppUserDetails(supplier)
                )))
                .andExpect(status().isBadRequest());

        // 5. Période valide -> 201 Created
        badPeriod.setCapacity(2);
        mockMvc.perform(post("/api/room-types/" + eco.getId() + "/periods")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(badPeriod))
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(
                        new com.agence.voyage.security.AppUserDetails(supplier)
                )))
                .andExpect(status().isCreated());

        // 6. Point 4 : Devis de séjour via GET /api/room-types/{id}/quote et comparaison avec total réservation
        java.time.LocalDate checkIn = java.time.LocalDate.now().plusDays(2);
        java.time.LocalDate checkOut = java.time.LocalDate.now().plusDays(5); // 3 nuits
        // Réactiver Chambre Confort pour test devis (prix: 1000 MAD / nuit)
        HotelRoomType confort = reloaded.getRoomTypes().stream().filter(r -> r.getName().equals("Chambre Confort")).findFirst().orElseThrow();

        // Ajouter une période couvrant ces dates
        OfferRequest.AvailabilityInput pConfort = new OfferRequest.AvailabilityInput();
        pConfort.setStartAt(checkIn.atTime(14, 0));
        pConfort.setEndAt(checkOut.atTime(12, 0));
        pConfort.setCapacity(5);
        pConfort.setCustomPricePerNight(BigDecimal.valueOf(1000.0));
        pConfort.setMinStayNights(1);
        mockMvc.perform(post("/api/room-types/" + confort.getId() + "/periods")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(pConfort))
                .with(org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user(
                        new com.agence.voyage.security.AppUserDetails(supplier)
                )))
                .andExpect(status().isCreated());

        String quoteRes = mockMvc.perform(get("/api/room-types/" + confort.getId() + "/quote")
                .param("checkIn", checkIn.toString())
                .param("checkOut", checkOut.toString())
                .param("rooms", "2")
                .param("adults", "3")
                .param("children", "0"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        var quoteNode = objectMapper.readTree(quoteRes);
        assertEquals(3, quoteNode.get("nights").asInt());
        assertEquals(2, quoteNode.get("rooms").asInt());
        // 3 nuits x 1000 MAD x 2 chambres = 6000.00 MAD
        assertEquals(6000.0, quoteNode.get("totalPrice").asDouble(), 0.01);
    }
}
