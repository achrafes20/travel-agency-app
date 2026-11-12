package com.agence.voyage.service;

import com.agence.voyage.entity.*;
import com.agence.voyage.exception.ResourceNotFoundException;
import com.agence.voyage.repository.HotelRoomTypeRepository;
import com.agence.voyage.repository.OfferAvailabilityRepository;
import com.agence.voyage.repository.OfferRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@Transactional
public class HotelRoomTypeService {

    private final HotelRoomTypeRepository roomTypeRepository;
    private final OfferRepository offerRepository;
    private final OfferAvailabilityRepository availabilityRepository;

    public HotelRoomTypeService(HotelRoomTypeRepository roomTypeRepository,
                                OfferRepository offerRepository,
                                OfferAvailabilityRepository availabilityRepository) {
        this.roomTypeRepository = roomTypeRepository;
        this.offerRepository = offerRepository;
        this.availabilityRepository = availabilityRepository;
    }

    public HotelRoomType createRoomType(Long hotelId, HotelRoomType roomType) {
        Hotel hotel = (Hotel) offerRepository.findById(hotelId)
                .filter(o -> o instanceof Hotel)
                .orElseThrow(() -> new ResourceNotFoundException("Hôtel introuvable : " + hotelId));

        roomType.setHotel(hotel);
        hotel.getRoomTypes().add(roomType);
        HotelRoomType saved = roomTypeRepository.save(roomType);
        hotel.syncBasePrice();
        offerRepository.save(hotel);
        return saved;
    }

    public HotelRoomType updateRoomType(Long roomTypeId, HotelRoomType update) {
        HotelRoomType roomType = roomTypeRepository.findById(roomTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable : " + roomTypeId));

        if (update.getName() != null) roomType.setName(update.getName());
        if (update.getDescription() != null) roomType.setDescription(update.getDescription());
        if (update.getPricePerNight() != null) roomType.setPricePerNight(update.getPricePerNight());
        if (update.getMaxAdults() != null) roomType.setMaxAdults(update.getMaxAdults());
        if (update.getMaxChildren() != null) roomType.setMaxChildren(update.getMaxChildren());
        if (update.getTotalRooms() != null) roomType.setTotalRooms(update.getTotalRooms());
        if (update.getMealPlan() != null) roomType.setMealPlan(update.getMealPlan());
        if (update.getRoomSizeSqm() != null) roomType.setRoomSizeSqm(update.getRoomSizeSqm());
        if (update.getBedType() != null) roomType.setBedType(update.getBedType());
        if (update.getActive() != null) roomType.setActive(update.getActive());

        HotelRoomType saved = roomTypeRepository.save(roomType);
        Hotel hotel = roomType.getHotel();
        if (hotel != null) {
            hotel.syncBasePrice();
            offerRepository.save(hotel);
        }
        return saved;
    }

    public HotelRoomType setRoomTypeActive(Long roomTypeId, boolean active) {
        HotelRoomType roomType = roomTypeRepository.findById(roomTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable : " + roomTypeId));
        roomType.setActive(active);
        HotelRoomType saved = roomTypeRepository.save(roomType);
        Hotel hotel = roomType.getHotel();
        if (hotel != null) {
            hotel.syncBasePrice();
            offerRepository.save(hotel);
        }
        return saved;
    }

    public OfferAvailability updateAvailabilityPrice(Long availabilityId, BigDecimal customPrice) {
        OfferAvailability availability = availabilityRepository.findById(availabilityId)
                .orElseThrow(() -> new ResourceNotFoundException("Disponibilité introuvable : " + availabilityId));
        availability.setCustomPricePerNight(customPrice);
        OfferAvailability saved = availabilityRepository.save(availability);
        if (availability.getRoomType() != null && availability.getRoomType().getHotel() != null) {
            Hotel hotel = availability.getRoomType().getHotel();
            hotel.syncBasePrice();
            offerRepository.save(hotel);
        }
        return saved;
    }

    public void syncHotelBasePrice(Long hotelId) {
        Hotel hotel = (Hotel) offerRepository.findById(hotelId)
                .filter(o -> o instanceof Hotel)
                .orElseThrow(() -> new ResourceNotFoundException("Hôtel introuvable : " + hotelId));
        hotel.syncBasePrice();
        offerRepository.save(hotel);
    }
}

