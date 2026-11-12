package com.agence.voyage.config;

import com.agence.voyage.entity.Hotel;
import com.agence.voyage.entity.HotelRoomType;
import com.agence.voyage.entity.Offer;
import com.agence.voyage.entity.OfferAvailability;
import com.agence.voyage.repository.HotelRoomTypeRepository;
import com.agence.voyage.repository.OfferAvailabilityRepository;
import com.agence.voyage.repository.OfferRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@TestPropertySource(properties = {
    "app.seed.enabled=true",
    "app.seed.password=password123"
})
@DisplayName("Test d'idempotence de DataSeeder (Double exécution et ANO-04)")
class DataSeederIdempotencyTest {

    @Autowired
    private DataSeeder dataSeeder;

    @Autowired
    private OfferRepository offerRepository;

    @Autowired
    private HotelRoomTypeRepository hotelRoomTypeRepository;

    @Autowired
    private OfferAvailabilityRepository offerAvailabilityRepository;

    @Test
    @Transactional
    @DisplayName("DataSeeder exécuté 2 fois : aucun doublon de types de chambre ni de disponibilités")
    void testDataSeederIdempotenceDoubleRun() throws Exception {
        // Premier passage (exécuté au démarrage ou relancé)
        dataSeeder.run();

        List<Offer> hotelsBefore = offerRepository.findAll().stream()
                .filter(o -> o instanceof Hotel)
                .toList();
        assertFalse(hotelsBefore.isEmpty(), "Au moins un hôtel doit être initialisé");

        long roomTypesCount1 = hotelRoomTypeRepository.count();
        long availabilitiesCount1 = offerAvailabilityRepository.count();

        // Second passage immédiat (rejeu de DataSeeder)
        dataSeeder.run();

        List<Offer> hotelsAfter = offerRepository.findAll().stream()
                .filter(o -> o instanceof Hotel)
                .toList();
        long roomTypesCount2 = hotelRoomTypeRepository.count();
        long availabilitiesCount2 = offerAvailabilityRepository.count();

        assertEquals(hotelsBefore.size(), hotelsAfter.size(), "Le nombre d'hôtels doit rester strictement identique");
        assertEquals(roomTypesCount1, roomTypesCount2, "Aucun type de chambre ne doit être dupliqué lors d'un second passage");
        assertEquals(availabilitiesCount1, availabilitiesCount2, "Aucune disponibilité ne doit être dupliquée lors d'un second passage");

        // Vérifier que chaque hôtel possède exactement 2 types de chambre distincts
        for (Offer o : hotelsAfter) {
            Hotel h = (Hotel) o;
            assertEquals(2, h.getRoomTypes().size(), "Chaque hôtel de démo doit avoir exactement 2 types de chambre");
            // Vérifier que le base_price est aligné avec le prix min des chambres
            double minRoomPrice = h.getRoomTypes().stream()
                    .mapToDouble(r -> r.getPricePerNight().doubleValue())
                    .min().orElse(0.0);
            assertEquals(minRoomPrice, h.getBasePrice(), 0.01, "Le basePrice doit être synchronisé avec le MIN(price_per_night)");
        }
    }

    @Test
    @Transactional
    @DisplayName("Mise à niveau des hôtels existants (Point 1) : hôtel migré V16 sans période future reçoit ses périodes, 2e run = 0 ligne")
    void testMigratedHotelWithoutFuturePeriodsGetsSeededAndIdempotent() throws Exception {
        dataSeeder.run();

        // Trouver un hôtel de démo existant
        Hotel hotel = (Hotel) offerRepository.findAll().stream()
                .filter(o -> o instanceof Hotel)
                .findFirst().orElseThrow();

        // Simuler l'état post-migration V16 : vider ses disponibilités futures pour son type de chambre
        hotel.getAvailabilities().clear();
        offerRepository.saveAndFlush(hotel);

        long availabilitiesBefore = offerAvailabilityRepository.count();

        // Exécuter DataSeeder pour la mise à niveau
        dataSeeder.run();

        Hotel updated = (Hotel) offerRepository.findById(hotel.getId()).orElseThrow();
        // Doit avoir créé les 2 périodes futures pour chaque type de chambre actif
        assertFalse(updated.getAvailabilities().isEmpty(), "Les périodes futures doivent avoir été créées pour l'hôtel migré");
        assertTrue(updated.getAvailabilities().stream().anyMatch(a -> a.getEndAt().isAfter(LocalDateTime.now())), "Les nuits doivent être ouvertes");

        long availabilitiesAfterFirst = offerAvailabilityRepository.count();
        assertTrue(availabilitiesAfterFirst > availabilitiesBefore, "Des disponibilités futures ont été créées");

        // 2e démarrage immédiat : 0 ligne créée !
        dataSeeder.run();
        long availabilitiesAfterSecond = offerAvailabilityRepository.count();
        assertEquals(availabilitiesAfterFirst, availabilitiesAfterSecond, "Le 2e démarrage ne doit créer aucune ligne supplémentaire (0 doublon)");
    }

    @Test
    @Transactional
    @DisplayName("Un type de chambre fermé volontairement (inactif) ou hôtel hors démo ne reçoit aucune période au démarrage")
    void testInactiveRoomTypeAndNonDemoHotelNeverReopened() throws Exception {
        dataSeeder.run();

        Hotel hotel = (Hotel) offerRepository.findAll().stream()
                .filter(o -> o instanceof Hotel)
                .findFirst().orElseThrow();

        // Désactiver volontairement une chambre
        HotelRoomType closedRoom = hotel.getRoomTypes().get(0);
        closedRoom.setActive(false);
        hotel.getAvailabilities().removeIf(a -> a.getRoomType() != null && a.getRoomType().getId().equals(closedRoom.getId()));
        hotelRoomTypeRepository.saveAndFlush(closedRoom);
        offerRepository.saveAndFlush(hotel);

        long availabilitiesBefore = offerAvailabilityRepository.count();

        // Relancer DataSeeder
        dataSeeder.run();

        Hotel reloaded = (Hotel) offerRepository.findById(hotel.getId()).orElseThrow();
        boolean hasPeriodForClosed = reloaded.getAvailabilities().stream()
                .anyMatch(a -> a.getRoomType() != null && a.getRoomType().getId().equals(closedRoom.getId()));
        assertFalse(hasPeriodForClosed, "Le type de chambre désactivé ne doit JAMAIS recevoir de périodes automatiques");

        // Créer un hôtel fournisseur personnalisé hors démo
        Hotel customHotel = new Hotel();
        customHotel.setTitle("Hôtel Privé Fournisseur Personnalisé");
        customHotel.setSupplier(hotel.getSupplier());
        customHotel.setCity(hotel.getCity());
        customHotel.setBasePrice(800.0);
        customHotel.setActive(true);
        customHotel.setStars(4);
        customHotel = offerRepository.saveAndFlush(customHotel);

        HotelRoomType customRoom = new HotelRoomType();
        customRoom.setHotel(customHotel);
        customRoom.setName("Chambre Fournisseur");
        customRoom.setPricePerNight(BigDecimal.valueOf(800.0));
        customRoom.setTotalRooms(3);
        customRoom.setMaxAdults(2);
        customRoom.setActive(true);
        customRoom = hotelRoomTypeRepository.saveAndFlush(customRoom);
        customHotel.getRoomTypes().add(customRoom);
        offerRepository.saveAndFlush(customHotel);

        long customAvailsBefore = offerAvailabilityRepository.count();
        dataSeeder.run();
        long customAvailsAfter = offerAvailabilityRepository.count();
        assertEquals(customAvailsBefore, customAvailsAfter, "Un hôtel personnalisé hors templates démo ne reçoit aucune période générée par DataSeeder");
    }
}
