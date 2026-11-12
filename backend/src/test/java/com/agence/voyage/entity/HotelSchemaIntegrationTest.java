package com.agence.voyage.entity;

import com.agence.voyage.repository.*;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class HotelSchemaIntegrationTest {

    @Autowired
    private OfferRepository offerRepository;

    @Autowired
    private HotelRoomTypeRepository roomTypeRepository;

    @Autowired
    private CityRepository cityRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private BookingRepository bookingRepository;

    @Test
    @DisplayName("Vérifie la conformité du schéma JPA avec la migration V16 pour les entités Hôtels")
    void testHotelRoomTypeAndRelationsSchema() {
        City city = cityRepository.findAll().stream().findFirst().orElseGet(() -> {
            City c = new City();
            c.setName("Marrakech Test");
            c.setNormalizedName("marrakech test");
            return cityRepository.save(c);
        });

        User supplier = userRepository.findByEmailIgnoreCase("hotel.supplier@atlas.test").orElseGet(() -> {
            User u = new User();
            u.setEmail("hotel.supplier@atlas.test");
            u.setFullName("Fournisseur Test");
            u.setPassword("password123");
            u.setRole(Role.SUPPLIER);
            return userRepository.save(u);
        });

        // 1. Création de l'établissement hôtel parent
        Hotel hotel = new Hotel();
        hotel.setTitle("Palais des Roses Test");
        hotel.setDescription("Hôtel de charme 5 étoiles");
        hotel.setBasePrice(1200.0);
        hotel.setCity(city);
        hotel.setSupplier(supplier);
        hotel.setActive(true);
        hotel.setStars(5);
        hotel.setAddress("Hivernage, Marrakech");
        hotel.setCheckInTime(LocalTime.of(15, 0));
        hotel.setCheckOutTime(LocalTime.of(11, 0));
        hotel.setLatitude(new BigDecimal("31.62950000"));
        hotel.setLongitude(new BigDecimal("-7.98110000"));
        hotel.setCancellationNotes("Annulation gratuite jusqu'à 48h");
        hotel.setChildrenPolicy("Lit bébé gratuit jusqu'à 2 ans");
        hotel.setAmenities(new HashSet<>(Set.of(HotelAmenity.WIFI, HotelAmenity.SWIMMING_POOL, HotelAmenity.SPA)));
        hotel.setImages(new ArrayList<>(List.of("/images/hotel1.jpg")));

        Hotel savedHotel = offerRepository.save(hotel);
        assertNotNull(savedHotel.getId());
        assertEquals(5, savedHotel.getStars());
        assertTrue(savedHotel.getAmenities().contains(HotelAmenity.SWIMMING_POOL));

        // 2. Création des types de chambres enfants
        HotelRoomType roomType = new HotelRoomType();
        roomType.setHotel(savedHotel);
        roomType.setName("Suite Royale Ocre");
        roomType.setDescription("Suite spacieuse avec terrasse privative");
        roomType.setMaxAdults(2);
        roomType.setMaxChildren(1);
        roomType.setTotalRooms(5);
        roomType.setPricePerNight(new BigDecimal("1500.00"));
        roomType.setMealPlan(MealPlan.BREAKFAST_INCLUDED);
        roomType.setRoomSizeSqm(45);
        roomType.setBedType("King Size");
        roomType.setActive(true);
        roomType.setAmenities(new HashSet<>(Set.of(RoomAmenity.WIFI, RoomAmenity.AIR_CONDITIONING, RoomAmenity.BALCONY)));
        roomType.setImages(new ArrayList<>(List.of("/images/room1.jpg")));

        HotelRoomType savedRoom = roomTypeRepository.save(roomType);
        assertNotNull(savedRoom.getId());
        assertEquals(MealPlan.BREAKFAST_INCLUDED, savedRoom.getMealPlan());
        assertEquals(5, savedRoom.getTotalRooms());
        assertTrue(savedRoom.getAmenities().contains(RoomAmenity.BALCONY));

        // 3. Rattachement d'une disponibilité avec custom price et min stay
        OfferAvailability avail = new OfferAvailability();
        avail.setStartAt(LocalDateTime.of(2026, 12, 1, 14, 0));
        avail.setEndAt(LocalDateTime.of(2026, 12, 15, 12, 0));
        avail.setCapacity(4);
        avail.setRoomType(savedRoom);
        avail.setCustomPricePerNight(new BigDecimal("1700.00"));
        avail.setMinStayNights(2);

        savedHotel.getAvailabilities().add(avail);
        offerRepository.save(savedHotel);

        // 4. Test du verrouillage pessimiste sur le type de chambre
        HotelRoomType lockedRoom = roomTypeRepository.findByIdWithLock(savedRoom.getId()).orElse(null);
        assertNotNull(lockedRoom);
        assertEquals("Suite Royale Ocre", lockedRoom.getName());

        // 5. Test des nouvelles colonnes sur BookingItem
        BookingItem item = new BookingItem();
        item.setOffer(savedHotel);
        item.setHotelRoomType(savedRoom);
        item.setTitleSnapshot(savedHotel.getTitle() + " - " + savedRoom.getName());
        item.setQuantity(1);
        item.setRooms(1);
        item.setNights(3);
        item.setCheckInDate(LocalDate.of(2026, 12, 2));
        item.setCheckOutDate(LocalDate.of(2026, 12, 5));
        item.setUnitPrice(new BigDecimal("1700.00"));
        item.setLineTotal(new BigDecimal("5100.00"));
        item.setServiceStartAt(LocalDateTime.of(2026, 12, 2, 14, 0));
        item.setServiceEndAt(LocalDateTime.of(2026, 12, 5, 12, 0));

        assertEquals(LocalDate.of(2026, 12, 2), item.getCheckInDate());
        assertEquals(LocalDate.of(2026, 12, 5), item.getCheckOutDate());
        assertEquals(3, item.getNights());
        assertEquals(1, item.getRooms());
        assertEquals(savedRoom.getId(), item.getHotelRoomType().getId());
    }
}

