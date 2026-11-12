package com.agence.voyage.service;

import com.agence.voyage.entity.*;
import com.agence.voyage.repository.HotelRoomTypeRepository;
import com.agence.voyage.repository.OfferAvailabilityRepository;
import com.agence.voyage.repository.OfferRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("Tests de synchronisation du base_price de l'hôtel (HotelRoomTypeService - Point 4)")
class HotelRoomTypeServiceTest {

    @Mock
    private HotelRoomTypeRepository roomTypeRepository;

    @Mock
    private OfferRepository offerRepository;

    @Mock
    private OfferAvailabilityRepository availabilityRepository;

    @InjectMocks
    private HotelRoomTypeService roomTypeService;

    private Hotel hotel;
    private HotelRoomType standardRoom;
    private HotelRoomType deluxeRoom;

    @BeforeEach
    void setUp() {
        hotel = new Hotel();
        hotel.setId(1L);
        hotel.setTitle("Atlas Hotel Test");
        hotel.setRoomTypes(new ArrayList<>());
        hotel.setBasePrice(0.0);

        standardRoom = new HotelRoomType();
        standardRoom.setId(101L);
        standardRoom.setName("Standard");
        standardRoom.setPricePerNight(new BigDecimal("800.00"));
        standardRoom.setActive(true);
        standardRoom.setHotel(hotel);

        deluxeRoom = new HotelRoomType();
        deluxeRoom.setId(102L);
        deluxeRoom.setName("Deluxe");
        deluxeRoom.setPricePerNight(new BigDecimal("600.00"));
        deluxeRoom.setActive(true);
        deluxeRoom.setHotel(hotel);
    }

    @Test
    @DisplayName("Création d'un type de chambre : synchronise le base_price de l'hôtel")
    void testCreateRoomTypeSynchronizesBasePrice() {
        when(offerRepository.findById(1L)).thenReturn(Optional.of(hotel));
        when(roomTypeRepository.save(any(HotelRoomType.class))).thenAnswer(i -> i.getArgument(0));

        roomTypeService.createRoomType(1L, standardRoom);

        assertEquals(800.0, hotel.getBasePrice(), "Le base_price de l'hôtel doit être mis à jour à 800 MAD");
        verify(offerRepository, atLeastOnce()).save(hotel);
    }

    @Test
    @DisplayName("Création d'un second type de chambre moins cher : met à jour le base_price au minimum (600 MAD)")
    void testCreateCheaperRoomTypeUpdatesBasePrice() {
        when(offerRepository.findById(1L)).thenReturn(Optional.of(hotel));
        when(roomTypeRepository.save(any(HotelRoomType.class))).thenAnswer(i -> i.getArgument(0));

        roomTypeService.createRoomType(1L, standardRoom);
        assertEquals(800.0, hotel.getBasePrice());

        roomTypeService.createRoomType(1L, deluxeRoom);
        assertEquals(600.0, hotel.getBasePrice(), "Le base_price doit basculer sur le prix minimum de 600 MAD");
    }

    @Test
    @DisplayName("Désactivation du type de chambre le moins cher : le base_price remonte au type actif restant (800 MAD)")
    void testDeactivateCheapestRoomTypeRestoresHigherBasePrice() {
        hotel.getRoomTypes().add(standardRoom);
        hotel.getRoomTypes().add(deluxeRoom);
        hotel.syncBasePrice();
        assertEquals(600.0, hotel.getBasePrice());

        when(roomTypeRepository.findById(102L)).thenReturn(Optional.of(deluxeRoom));
        when(roomTypeRepository.save(any(HotelRoomType.class))).thenAnswer(i -> i.getArgument(0));

        roomTypeService.setRoomTypeActive(102L, false);

        assertFalse(deluxeRoom.getActive());
        assertEquals(800.0, hotel.getBasePrice(), "Le base_price doit redevenir 800 MAD car la chambre à 600 est inactive");
        verify(offerRepository, atLeastOnce()).save(hotel);
    }

    @Test
    @DisplayName("Modification du prix d'un type de chambre : le base_price est synchronisé")
    void testUpdateRoomTypePriceSynchronizesBasePrice() {
        hotel.getRoomTypes().add(standardRoom);
        hotel.syncBasePrice();
        assertEquals(800.0, hotel.getBasePrice());

        when(roomTypeRepository.findById(101L)).thenReturn(Optional.of(standardRoom));
        when(roomTypeRepository.save(any(HotelRoomType.class))).thenAnswer(i -> i.getArgument(0));

        HotelRoomType update = new HotelRoomType();
        update.setPricePerNight(new BigDecimal("750.00"));

        roomTypeService.updateRoomType(101L, update);

        assertEquals(new BigDecimal("750.00"), standardRoom.getPricePerNight());
        assertEquals(750.0, hotel.getBasePrice(), "Le base_price doit passer à 750 MAD");
        verify(offerRepository, atLeastOnce()).save(hotel);
    }

    @Test
    @DisplayName("Modification du prix d'une période : déclenche la synchronisation de l'hôtel")
    void testUpdateAvailabilityPriceSynchronizesBasePrice() {
        hotel.getRoomTypes().add(standardRoom);
        OfferAvailability availability = new OfferAvailability();
        availability.setId(201L);
        availability.setRoomType(standardRoom);

        when(availabilityRepository.findById(201L)).thenReturn(Optional.of(availability));
        when(availabilityRepository.save(any(OfferAvailability.class))).thenAnswer(i -> i.getArgument(0));

        roomTypeService.updateAvailabilityPrice(201L, new BigDecimal("850.00"));

        assertEquals(new BigDecimal("850.00"), availability.getCustomPricePerNight());
        verify(offerRepository, atLeastOnce()).save(hotel);
    }
}

