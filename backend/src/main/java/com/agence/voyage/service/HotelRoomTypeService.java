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
import java.util.ArrayList;
import java.util.List;

@Service
@Transactional
public class HotelRoomTypeService {

    private final HotelRoomTypeRepository roomTypeRepository;
    private final OfferRepository offerRepository;
    private final OfferAvailabilityRepository availabilityRepository;
    private final UserRepository userRepository;
    private HotelOccupancy occupancy;
    private SettingService settingService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setOccupancy(HotelOccupancy occupancy) { this.occupancy = occupancy; }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    public void setSettingService(SettingService settingService) { this.settingService = settingService; }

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
        if (actor.getRole() == Role.ADMIN) return;
        if (actor.getRole() != Role.SUPPLIER || offer.getSupplier() == null || !offer.getSupplier().getId().equals(actorId)) {
            throw new ForbiddenException("Vous n'êtes pas propriétaire de cet établissement");
        }
    }

    /** Planning d'occupation : pour chaque type de chambre et chaque nuit de [from, to[, chambres ouvertes et réservées. */
    public record OccupancyGrid(Long hotelId, String hotelTitle, LocalDate from, LocalDate to, List<LocalDate> nights, List<OccupancyRow> rows) {}
    public record OccupancyRow(Long roomTypeId, String name, boolean active, Integer totalRooms, List<OccupancyNight> nights) {}
    /** capacity null : nuit fermée à la vente (aucune période). */
    public record OccupancyNight(LocalDate date, Integer capacity, int booked, BigDecimal price) {}

    @Transactional(readOnly = true)
    public OccupancyGrid occupancy(Long hotelId, LocalDate from, LocalDate to, Long actorId) {
        Hotel hotel = (Hotel) offerRepository.findById(hotelId)
                .map(org.hibernate.Hibernate::unproxy).filter(o -> o instanceof Hotel).map(Offer.class::cast)
                .orElseThrow(() -> new ResourceNotFoundException("Hôtel introuvable : " + hotelId));
        checkPermission(hotel, actorId);
        if (from == null) from = LocalDate.now();
        if (to == null || !to.isAfter(from)) to = from.plusDays(14);
        if (java.time.temporal.ChronoUnit.DAYS.between(from, to) > 62) {
            throw new BusinessException("Le planning est limité à 62 nuits");
        }
        List<LocalDate> nights = from.datesUntil(to).toList();
        List<OccupancyRow> rows = new java.util.ArrayList<>();
        for (HotelRoomType rt : hotel.getRoomTypes()) {
            List<OfferAvailability> periods = rt.getAvailabilities() != null ? rt.getAvailabilities() : List.of();
            var stays = occupancy == null || rt.getId() == null ? List.<com.agence.voyage.entity.BookingItem>of() : occupancy.activeStays(rt.getId(), from, to);
            List<OccupancyNight> cells = nights.stream().map(night -> {
                OfferAvailability p = periods.stream().filter(a -> BookingPricing.coversNight(a, night)).findFirst().orElse(null);
                BigDecimal price = p == null ? null : p.getCustomPricePerNight() != null ? p.getCustomPricePerNight() : rt.getPricePerNight();
                return new OccupancyNight(night, p == null ? null : p.getCapacity(), HotelOccupancy.bookedOn(stays, night), price);
            }).toList();
            rows.add(new OccupancyRow(rt.getId(), rt.getName(), Boolean.TRUE.equals(rt.getActive()), rt.getTotalRooms(), cells));
        }
        return new OccupancyGrid(hotel.getId(), hotel.getTitle(), from, to, nights, rows);
    }

    public List<OfferResponse.RoomTypeView> findRoomTypesByHotel(Long hotelId) {
        Hotel hotel = (Hotel) offerRepository.findById(hotelId)
                .filter(o -> o instanceof Hotel)
                .orElseThrow(() -> new ResourceNotFoundException("Hôtel introuvable : " + hotelId));
        hotel.getRoomTypes().forEach(rt -> org.hibernate.Hibernate.initialize(rt.getAvailabilities()));
        return hotel.getRoomTypes().stream().map(OfferResponse.RoomTypeView::from).toList();
    }

    public OfferResponse.RoomTypeView createRoomType(Long hotelId, OfferRequest.RoomTypeInput input, Long actorId) {
        Hotel hotel = (Hotel) offerRepository.findById(hotelId)
                .filter(o -> o instanceof Hotel)
                .orElseThrow(() -> new ResourceNotFoundException("Hôtel introuvable : " + hotelId));

        checkPermission(hotel, actorId);

        if (input.getMaxAdults() == null) input.setMaxAdults(2);
        if (input.getMaxChildren() == null) input.setMaxChildren(0);
        if (input.getTotalRooms() == null) input.setTotalRooms(1);
        HotelInventoryRules.validateRoomType(input, "");
        String wanted = input.getName().trim();
        if (hotel.getRoomTypes().stream().anyMatch(rt -> rt.getName() != null && rt.getName().trim().equalsIgnoreCase(wanted))) {
            throw new BusinessException("Un type de chambre « " + wanted + " » existe déjà dans cet établissement");
        }

        HotelRoomType roomType = new HotelRoomType();
        roomType.setHotel(hotel);
        HotelInventoryRules.applyRoomFields(roomType, input);
        hotel.getRoomTypes().add(roomType);
        HotelRoomType saved = roomTypeRepository.save(roomType);
        if (input.getAvailabilities() != null) {
            HotelInventoryRules.syncPeriods(hotel, saved, input.getAvailabilities(), occupancy);
        }
        hotel.setStock(HotelInventoryRules.totalRooms(hotel));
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
            if (input.getPricePerNight().compareTo(BigDecimal.ZERO) <= 0) throw new BusinessException("Le prix par nuit doit être supérieur à 0");
            roomType.setPricePerNight(input.getPricePerNight());
        }
        if (input.getMaxAdults() != null) {
            if (input.getMaxAdults() < 1 || input.getMaxAdults() > HotelInventoryRules.MAX_GUESTS_PER_ROOM) throw new BusinessException("La capacité adultes doit être comprise entre 1 et " + HotelInventoryRules.MAX_GUESTS_PER_ROOM);
            roomType.setMaxAdults(input.getMaxAdults());
        }
        if (input.getMaxChildren() != null) {
            if (input.getMaxChildren() < 0 || input.getMaxChildren() > HotelInventoryRules.MAX_GUESTS_PER_ROOM) throw new BusinessException("La capacité enfants doit être comprise entre 0 et " + HotelInventoryRules.MAX_GUESTS_PER_ROOM);
            roomType.setMaxChildren(input.getMaxChildren());
        }
        if (input.getTotalRooms() != null) {
            if (input.getTotalRooms() < 1 || input.getTotalRooms() > HotelInventoryRules.MAX_ROOMS_PER_TYPE) throw new BusinessException("Le nombre de chambres doit être compris entre 1 et " + HotelInventoryRules.MAX_ROOMS_PER_TYPE);
            HotelInventoryRules.applyTotalRooms(roomType, input.getTotalRooms(), occupancy);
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

        HotelInventoryRules.validatePeriod(roomType, input);
        int capacity = input.getCapacity() != null ? input.getCapacity() : roomType.getTotalRooms();
        OfferAvailability availability = new OfferAvailability(roomType, input.getStartAt(), input.getEndAt(), capacity,
                input.getCustomPricePerNight(), input.getMinStayNights() != null ? input.getMinStayNights() : 1);
        java.util.List<OfferAvailability> all = new java.util.ArrayList<>(roomType.getAvailabilities());
        all.add(availability);
        HotelInventoryRules.checkNoOverlap(roomType, all);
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
        // Les réservations d'hôtel sont comptées par nuit (sans allocation) : on vérifie l'occupation.
        HotelInventoryRules.checkPeriodChange(period, null, null, 0, occupancy);

        if (hotel != null) hotel.getAvailabilities().remove(period);
        if (roomType != null) roomType.getAvailabilities().remove(period);
        availabilityRepository.delete(period);

        if (hotel != null) {
            hotel.syncBasePrice();
            offerRepository.save(hotel);
        }
    }

    /**
     * Action sur des nuits [from, to[ d'un type de chambre, depuis le planning :
     * OPEN  : ouvre (ou modifie) ces nuits avec une capacité, un prix (null = tarif standard) et un séjour minimum ;
     * CLOSE : ferme ces nuits à la vente (refusé si une chambre y est réservée).
     * Les périodes existantes sont découpées autour de l'intervalle, puis les périodes voisines identiques sont fusionnées.
     */
    public record NightsRequest(LocalDate from, LocalDate to, String action, Integer capacity, BigDecimal price, Integer minStayNights) {}

    public List<OfferResponse.AvailabilityView> updateNights(Long roomTypeId, NightsRequest r, Long actorId) {
        HotelRoomType rt = roomTypeRepository.findById(roomTypeId)
                .orElseThrow(() -> new ResourceNotFoundException("Type de chambre introuvable : " + roomTypeId));
        Hotel hotel = rt.getHotel();
        checkPermission(hotel, actorId);
        String room = "« " + rt.getName() + " »";
        if (r == null || r.from() == null || r.to() == null || !r.to().isAfter(r.from()))
            throw new BusinessException("Choisissez au moins une nuit (date de fin après la date de début)");
        LocalDate today = LocalDate.now(BookingPricing.CASABLANCA_ZONE);
        if (r.from().isBefore(today)) throw new BusinessException("Les nuits passées ne peuvent plus être modifiées");
        if (java.time.temporal.ChronoUnit.DAYS.between(r.from(), r.to()) > 366)
            throw new BusinessException("Une modification couvre au plus 366 nuits");
        boolean close = "CLOSE".equalsIgnoreCase(r.action());
        if (!close && !"OPEN".equalsIgnoreCase(r.action())) throw new BusinessException("Action inconnue : OPEN ou CLOSE attendu");
        int booked = occupancy == null ? 0 : occupancy.maxBooked(rt, r.from(), r.to());
        int capacity = r.capacity() != null ? r.capacity() : rt.getTotalRooms();
        if (close && booked > 0)
            throw new BusinessException("Impossible de fermer ces nuits de " + room + " : " + booked + " chambre(s) y sont déjà réservées");
        if (!close) {
            if (capacity < 1 || capacity > rt.getTotalRooms())
                throw new BusinessException("Le nombre de chambres ouvertes de " + room + " doit être compris entre 1 et " + rt.getTotalRooms());
            if (capacity < booked)
                throw new BusinessException("Au moins " + booked + " chambre(s) de " + room + " sont déjà réservées sur ces nuits");
            if (r.price() != null && r.price().signum() <= 0) throw new BusinessException("Le prix par nuit doit être supérieur à 0");
            if (r.minStayNights() != null && (r.minStayNights() < 1 || r.minStayNights() > 30))
                throw new BusinessException("Le séjour minimum doit être compris entre 1 et 30 nuits");
        }

        // 1. Découpe : retirer [from, to[ de chaque période qui le chevauche.
        for (OfferAvailability p : new ArrayList<>(rt.getAvailabilities())) {
            LocalDate s = p.getStartAt().toLocalDate(), e = p.getEndAt().toLocalDate();
            if (!s.isBefore(r.to()) || !e.isAfter(r.from())) continue;
            boolean left = s.isBefore(r.from()), right = e.isAfter(r.to());
            if (left && right) {
                OfferAvailability tail = new OfferAvailability(rt, r.to().atTime(p.getStartAt().toLocalTime()), p.getEndAt(),
                        p.getCapacity(), p.getCustomPricePerNight(), p.getMinStayNights());
                p.setEndAt(r.from().atTime(p.getEndAt().toLocalTime()));
                attach(hotel, rt, tail);
            } else if (left) {
                p.setEndAt(r.from().atTime(p.getEndAt().toLocalTime()));
            } else if (right) {
                p.setStartAt(r.to().atTime(p.getStartAt().toLocalTime()));
            } else {
                detach(hotel, rt, p);
            }
        }
        // 2. Nouvelle période pour les nuits ouvertes.
        if (!close) {
            attach(hotel, rt, new OfferAvailability(rt, r.from().atStartOfDay(), r.to().atStartOfDay(), capacity,
                    r.price(), r.minStayNights() != null ? r.minStayNights() : 1));
        }
        // 3. Fusion des périodes contiguës identiques (évite la fragmentation après plusieurs actions).
        List<OfferAvailability> sorted = new ArrayList<>(rt.getAvailabilities());
        sorted.sort(java.util.Comparator.comparing(OfferAvailability::getStartAt));
        for (int i = 1; i < sorted.size(); i++) {
            OfferAvailability a = sorted.get(i - 1), b = sorted.get(i);
            // Prix effectif : un prix de période égal au tarif standard équivaut à « pas de prix de saison ».
            BigDecimal pa = a.getCustomPricePerNight() != null ? a.getCustomPricePerNight() : rt.getPricePerNight();
            BigDecimal pb = b.getCustomPricePerNight() != null ? b.getCustomPricePerNight() : rt.getPricePerNight();
            boolean samePrice = pa != null && pb != null && pa.compareTo(pb) == 0;
            if (a.getEndAt().toLocalDate().equals(b.getStartAt().toLocalDate()) && java.util.Objects.equals(a.getCapacity(), b.getCapacity())
                    && samePrice && java.util.Objects.equals(a.getMinStayNights(), b.getMinStayNights()) && !b.hasAllocations()) {
                a.setEndAt(b.getEndAt());
                detach(hotel, rt, b);
                sorted.remove(i--);
            }
        }
        HotelInventoryRules.checkNoOverlap(rt, rt.getAvailabilities());
        roomTypeRepository.save(rt);
        hotel.syncBasePrice();
        offerRepository.save(hotel);
        return rt.getAvailabilities().stream()
                .sorted(java.util.Comparator.comparing(OfferAvailability::getStartAt))
                .map(OfferResponse.AvailabilityView::from).toList();
    }

    private void attach(Hotel hotel, HotelRoomType rt, OfferAvailability p) {
        hotel.getAvailabilities().add(p);
        rt.getAvailabilities().add(p);
        availabilityRepository.save(p);
    }

    private void detach(Hotel hotel, HotelRoomType rt, OfferAvailability p) {
        if (p.hasAllocations()) throw new BusinessException("Une période comportant des réservations ne peut pas être retirée");
        hotel.getAvailabilities().remove(p);
        rt.getAvailabilities().remove(p);
        availabilityRepository.delete(p);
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
        if (roomType.getHotel() == null || !Boolean.TRUE.equals(roomType.getHotel().getActive())) {
            throw new BusinessException(com.agence.voyage.exception.ErrorCode.OFFER_INACTIVE, "Cet établissement n'est plus disponible");
        }
        int maxStay = settingService != null ? settingService.getInt(SettingKeys.HOTEL_MAX_STAY_NIGHTS) : 30;
        BookingPricing.HotelStayPricing pricing = BookingPricing.calculateHotelStay(
                roomType, checkIn, checkOut, rooms, adults, children, maxStay, today);
        if (occupancy != null) {
            int free = occupancy.availableRooms(roomType, checkIn, checkOut);
            if (free < rooms) {
                throw new com.agence.voyage.exception.InsufficientCapacityException(free == 0
                        ? "« " + roomType.getName() + " » est complet pour ces dates"
                        : "Il ne reste que " + free + " chambre(s) « " + roomType.getName() + " » pour ces dates (demandées : " + rooms + ")");
            }
        }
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
