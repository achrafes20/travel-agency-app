package com.agence.voyage.service;

import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.dto.OfferResponse;
import com.agence.voyage.entity.*;
import com.agence.voyage.exception.BusinessException;
import com.agence.voyage.exception.ForbiddenException;
import com.agence.voyage.exception.ResourceNotFoundException;
import com.agence.voyage.repository.HotelRoomTypeRepository;
import com.agence.voyage.repository.OfferAvailabilityRepository;
import com.agence.voyage.repository.OfferRepository;
import com.agence.voyage.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Service
@Transactional
public class HotelRoomTypeService {

    private final HotelRoomTypeRepository roomTypeRepository;
    private final OfferRepository offerRepository;
    private final OfferAvailabilityRepository availabilityRepository;
    private final UserRepository userRepository;

    public HotelRoomTypeService(HotelRoomTypeRepository roomTypeRepository,
                                OfferRepository offerRepository,
                                OfferAvailabilityRepository availabilityRepository,
                                UserRepository userRepository) {
        this.roomTypeRepository = roomTypeRepository;
        this.offerRepository = offerRepository;
        this.availabilityRepository = availabilityRepository;
        this.userRepository = userRepository;
    }

    private void checkPermission(Offer offer, Long actorId) {
        if (actorId == null) return;
        User actor = userRepository.findById(actorId).orElseThrow(() -> new ResourceNotFoundException("Utilisateur introuvable"));
        if (actor.getRole() == Role.ADMIN || actor.getRole() == Role.AGENT) return;
        if (offer.getSupplier() != null && !offer.getSupplier().getId().equals(actorId)) {
            throw new ForbiddenException("Vous n'êtes pas propriétaire de cet établissement");
        }
    }

    public List<OfferResponse.RoomTypeView> findRoomTypesByHotel(Long hotelId) {
        Hotel hotel = (Hotel) offerRepository.findById(hotelId)
                .filter(o -> o instanceof Hotel)
                .orElseThrow(() -> new ResourceNotFoundException("Hôtel introuvable : " + hotelId));
        return hotel.getRoomTypes().stream().map(OfferResponse.RoomTypeView::from).toList();
    }

    public OfferResponse.RoomTypeView createRoomType(Long hotelId, OfferRequest.RoomTypeInput input, Long actorId) {
        Hotel hotel = (Hotel) offerRepository.findById(hotelId)
                .filter(o -> o instanceof Hotel)
                .orElseThrow(() -> new ResourceNotFoundException("Hôtel introuvable : " + hotelId));

        checkPermission(hotel, actorId);

        if (input.getName() == null || input.getName().isBlank()) {
            throw new BusinessException("Le nom du type de chambre est obligatoire");
        }
        if (input.getMaxAdults() != null && input.getMaxAdults() < 1) {
            throw new BusinessException("La capacité adultes doit être d'au moins 1");
        }
        if (input.getMaxChildren() != null && input.getMaxChildren() < 0) {
            throw new BusinessException("La capacité enfants ne peut pas être négative");
        }
        if (input.getTotalRooms() != null && input.getTotalRooms() < 1) {
            throw new BusinessException("Le nombre total de chambres doit être d'au moins 1");
        }
        if (input.getPricePerNight() != null && input.getPricePerNight().compareTo(BigDecimal.ZERO) < 0) {
            throw new BusinessException("Le prix par nuit ne peut pas être négatif");
        }

        HotelRoomType roomType = new HotelRoomType();
        roomType.setHotel(hotel);
        roomType.setName(input.getName().trim());
        roomType.setDescription(input.getDescription());
        roomType.setMaxAdults(input.getMaxAdults() != null ? input.getMaxAdults() : 2);
        roomType.setMaxChildren(input.getMaxChildren() != null ? input.getMaxChildren() : 0);
        roomType.setTotalRooms(input.getTotalRooms() != null ? input.getTotalRooms() : 1);
        roomType.setPricePerNight(input.getPricePerNight() != null ? input.getPricePerNight() : BigDecimal.ZERO);
        roomType.setMealPlan(input.getMealPlan() != null ? input.getMealPlan() : MealPlan.ROOM_ONLY);
        roomType.setRoomSizeSqm(input.getRoomSizeSqm());
        roomType.setBedType(input.getBedType());
        roomType.setActive(input.getActive() != null ? input.getActive() : true);
        if (input.getAmenities() != null) roomType.setAmenities(input.getAmenities());
        if (input.getImages() != null) roomType.setImages(input.getImages());

        hotel.getRoomTypes().add(roomType);
        HotelRoomType saved = roomTypeRepository.save(roomType);

        if (input.getAvailabilities() != null) {
            for (OfferRequest.AvailabilityInput avIn : input.getAvailabilities()) {
                OfferAvailability av = new OfferAvailability(saved, avIn.getStartAt(), avIn.getEndAt(),
                        avIn.getCapacity() != null ? avIn.getCapacity() : saved.getTotalRooms(),
                        saved.getPricePerNight(), 1);
                hotel.getAvailabilities().add(av);
                saved.getAvailabilities().add(av);
                availabilityRepository.save(av);
            }
        }

        hotel.syncBasePrice();
        offerRepository.save(hotel);
        return OfferResponse.RoomTypeView.from(saved);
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

    public OfferResponse.RoomTypeView updateRoomType(Long roomTypeId, OfferRequest.RoomTypeInput input, Long actorId) {
        HotelRoomType roomType = roomTypeRepository.findById(roomTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable : " + roomTypeId));

        checkPermission(roomType.getHotel(), actorId);

        if (input.getName() != null && !input.getName().isBlank()) roomType.setName(input.getName().trim());
        if (input.getDescription() != null) roomType.setDescription(input.getDescription());
        if (input.getPricePerNight() != null) {
            if (input.getPricePerNight().compareTo(BigDecimal.ZERO) < 0) throw new BusinessException("Prix invalide");
            roomType.setPricePerNight(input.getPricePerNight());
        }
        if (input.getMaxAdults() != null) {
            if (input.getMaxAdults() < 1) throw new BusinessException("Capacité adultes >= 1");
            roomType.setMaxAdults(input.getMaxAdults());
        }
        if (input.getMaxChildren() != null) {
            if (input.getMaxChildren() < 0) throw new BusinessException("Capacité enfants >= 0");
            roomType.setMaxChildren(input.getMaxChildren());
        }
        if (input.getTotalRooms() != null) {
            if (input.getTotalRooms() < 1) throw new BusinessException("Total chambres >= 1");
            roomType.setTotalRooms(input.getTotalRooms());
        }
        if (input.getMealPlan() != null) roomType.setMealPlan(input.getMealPlan());
        if (input.getRoomSizeSqm() != null) roomType.setRoomSizeSqm(input.getRoomSizeSqm());
        if (input.getBedType() != null) roomType.setBedType(input.getBedType());
        if (input.getActive() != null) roomType.setActive(input.getActive());
        if (input.getAmenities() != null) roomType.setAmenities(input.getAmenities());
        if (input.getImages() != null) roomType.setImages(input.getImages());

        HotelRoomType saved = roomTypeRepository.save(roomType);
        Hotel hotel = roomType.getHotel();
        if (hotel != null) {
            hotel.syncBasePrice();
            offerRepository.save(hotel);
        }
        return OfferResponse.RoomTypeView.from(saved);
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

    public OfferResponse.RoomTypeView toggleActive(Long roomTypeId, Long actorId) {
        HotelRoomType roomType = roomTypeRepository.findById(roomTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable : " + roomTypeId));
        checkPermission(roomType.getHotel(), actorId);
        roomType.setActive(!Boolean.TRUE.equals(roomType.getActive()));
        HotelRoomType saved = roomTypeRepository.save(roomType);
        Hotel hotel = roomType.getHotel();
        if (hotel != null) {
            hotel.syncBasePrice();
            offerRepository.save(hotel);
        }
        return OfferResponse.RoomTypeView.from(saved);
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

    public OfferResponse.AvailabilityView addPeriod(Long roomTypeId, OfferRequest.AvailabilityInput input, Long actorId) {
        HotelRoomType roomType = roomTypeRepository.findById(roomTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable : " + roomTypeId));
        Hotel hotel = roomType.getHotel();
        checkPermission(hotel, actorId);

        if (input.getStartAt() == null || input.getEndAt() == null) {
            throw new BusinessException("Les dates de début et de fin sont obligatoires");
        }
        if (!input.getEndAt().isAfter(input.getStartAt())) {
            throw new BusinessException("La date de fin doit être postérieure à la date de début");
        }
        int capacity = input.getCapacity() != null ? input.getCapacity() : roomType.getTotalRooms();
        if (capacity < 1) throw new BusinessException("La capacité doit être d'au moins 1");
        if (capacity > roomType.getTotalRooms()) {
            throw new BusinessException("La capacité (" + capacity + ") ne peut pas dépasser le nombre total de chambres (" + roomType.getTotalRooms() + ")");
        }

        OfferAvailability availability = new OfferAvailability(roomType, input.getStartAt(), input.getEndAt(),
                capacity,
                input.getCustomPricePerNight() != null ? input.getCustomPricePerNight() : roomType.getPricePerNight(),
                input.getMinStayNights() != null ? input.getMinStayNights() : 1);
        hotel.getAvailabilities().add(availability);
        roomType.getAvailabilities().add(availability);
        OfferAvailability saved = availabilityRepository.save(availability);

        hotel.syncBasePrice();
        offerRepository.save(hotel);
        return OfferResponse.AvailabilityView.from(saved);
    }

    public void deletePeriod(Long periodId, Long actorId) {
        OfferAvailability period = availabilityRepository.findById(periodId)
                .orElseThrow(() -> new ResourceNotFoundException("Période introuvable : " + periodId));
        HotelRoomType roomType = period.getRoomType();
        Hotel hotel = roomType != null ? roomType.getHotel() : null;
        if (hotel != null) checkPermission(hotel, actorId);

        if (period.hasAllocations()) {
            throw new BusinessException("Impossible de supprimer une période comportant des réservations");
        }

        if (hotel != null) hotel.getAvailabilities().remove(period);
        if (roomType != null) roomType.getAvailabilities().remove(period);
        availabilityRepository.delete(period);

        if (hotel != null) {
            hotel.syncBasePrice();
            offerRepository.save(hotel);
        }
    }

    public void syncHotelBasePrice(Long hotelId) {
        Hotel hotel = (Hotel) offerRepository.findById(hotelId)
                .filter(o -> o instanceof Hotel)
                .orElseThrow(() -> new ResourceNotFoundException("Hôtel introuvable : " + hotelId));
        hotel.syncBasePrice();
        offerRepository.save(hotel);
    }

    public record StayQuote(
            Long roomTypeId,
            String roomTypeName,
            LocalDate checkInDate,
            LocalDate checkOutDate,
            int nights,
            int rooms,
            int adults,
            int children,
            BigDecimal pricePerRoom,
            BigDecimal totalPrice,
            List<BookingPricing.HotelNightPricing> nightBreakdown
    ) {}

    public StayQuote quoteStay(Long roomTypeId, LocalDate checkIn, LocalDate checkOut, int rooms, int adults, int children) {
        HotelRoomType roomType = roomTypeRepository.findById(roomTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable : " + roomTypeId));
        LocalDate today = LocalDate.now(BookingPricing.CASABLANCA_ZONE);
        BookingPricing.HotelStayPricing pricing = BookingPricing.calculateHotelStay(
                roomType, checkIn, checkOut, rooms, adults, children, 30, today);
        return new StayQuote(
                roomType.getId(),
                roomType.getName(),
                checkIn,
                checkOut,
                pricing.nights(),
                pricing.rooms(),
                pricing.adults(),
                pricing.children(),
                pricing.pricePerRoom(),
                pricing.totalPrice(),
                pricing.nightBreakdown()
        );
    }
}
