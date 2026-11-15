package com.agence.voyage.controller;

import com.agence.voyage.dto.OfferRequest;
import com.agence.voyage.dto.OfferResponse;
import com.agence.voyage.security.AppUserDetails;
import com.agence.voyage.service.HotelRoomTypeService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@Tag(name = "Types de chambre", description = "Gestion des types de chambre et disponibilités par nuit d'un hôtel")
@RequestMapping("/api")
public class HotelRoomTypeController {

    private final HotelRoomTypeService roomTypeService;

    public HotelRoomTypeController(HotelRoomTypeService roomTypeService) {
        this.roomTypeService = roomTypeService;
    }

    @GetMapping("/offers/{hotelId}/room-types")
    @Operation(summary = "Lister les types de chambre d'un hôtel")
    public List<OfferResponse.RoomTypeView> listRoomTypes(@PathVariable Long hotelId) {
        return roomTypeService.findRoomTypesByHotel(hotelId);
    }

    @GetMapping("/offers/{hotelId}/occupancy")
    @Operation(summary = "Planning d'occupation d'un hôtel (propriétaire ou administrateur) : chambres ouvertes et réservées par nuit")
    public HotelRoomTypeService.OccupancyGrid occupancy(
            @PathVariable Long hotelId,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate from,
            @RequestParam(required = false) @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate to,
            @AuthenticationPrincipal AppUserDetails principal) {
        return roomTypeService.occupancy(hotelId, from, to, principal != null ? principal.getId() : null);
    }

    @PutMapping("/room-types/{roomTypeId}/nights")
    @Operation(summary = "Ouvrir, fermer ou modifier des nuits d'un type de chambre depuis le planning (propriétaire ou administrateur)")
    public List<OfferResponse.AvailabilityView> updateNights(@PathVariable Long roomTypeId,
                                                            @RequestBody HotelRoomTypeService.NightsRequest request,
                                                            @AuthenticationPrincipal AppUserDetails principal) {
        return roomTypeService.updateNights(roomTypeId, request, principal != null ? principal.getId() : null);
    }

    @GetMapping("/room-types/{roomTypeId}/quote")
    @Operation(summary = "Devis dynamique d'un séjour calculé par nuit selon BookingPricing")
    public HotelRoomTypeService.StayQuote quoteStay(
            @PathVariable Long roomTypeId,
            @RequestParam @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate checkIn,
            @RequestParam @org.springframework.format.annotation.DateTimeFormat(iso = org.springframework.format.annotation.DateTimeFormat.ISO.DATE) java.time.LocalDate checkOut,
            @RequestParam(defaultValue = "1") int rooms,
            @RequestParam(defaultValue = "1") int adults,
            @RequestParam(defaultValue = "0") int children) {
        return roomTypeService.quoteStay(roomTypeId, checkIn, checkOut, rooms, adults, children);
    }

    @PostMapping("/offers/{hotelId}/room-types")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Créer un type de chambre pour un hôtel")
    public OfferResponse.RoomTypeView createRoomType(@PathVariable Long hotelId,
                                                    @Valid @RequestBody OfferRequest.RoomTypeInput input,
                                                    @AuthenticationPrincipal AppUserDetails principal) {
        Long actorId = principal != null ? principal.getId() : null;
        return roomTypeService.createRoomType(hotelId, input, actorId);
    }

    @PutMapping("/room-types/{roomTypeId}")
    @Operation(summary = "Modifier un type de chambre")
    public OfferResponse.RoomTypeView updateRoomType(@PathVariable Long roomTypeId,
                                                    @Valid @RequestBody OfferRequest.RoomTypeInput input,
                                                    @AuthenticationPrincipal AppUserDetails principal) {
        Long actorId = principal != null ? principal.getId() : null;
        return roomTypeService.updateRoomType(roomTypeId, input, actorId);
    }

    @PatchMapping("/room-types/{roomTypeId}/toggle")
    @Operation(summary = "Activer ou désactiver un type de chambre")
    public OfferResponse.RoomTypeView toggleActive(@PathVariable Long roomTypeId,
                                                  @AuthenticationPrincipal AppUserDetails principal) {
        Long actorId = principal != null ? principal.getId() : null;
        return roomTypeService.toggleActive(roomTypeId, actorId);
    }

    @PostMapping("/room-types/{roomTypeId}/periods")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Ajouter une période de disponibilité pour un type de chambre")
    public OfferResponse.AvailabilityView addPeriod(@PathVariable Long roomTypeId,
                                                    @Valid @RequestBody OfferRequest.AvailabilityInput input,
                                                    @AuthenticationPrincipal AppUserDetails principal) {
        Long actorId = principal != null ? principal.getId() : null;
        return roomTypeService.addPeriod(roomTypeId, input, actorId);
    }

    @DeleteMapping("/room-types/periods/{periodId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Supprimer une période de disponibilité")
    public void deletePeriod(@PathVariable Long periodId,
                             @AuthenticationPrincipal AppUserDetails principal) {
        Long actorId = principal != null ? principal.getId() : null;
        roomTypeService.deletePeriod(periodId, actorId);
    }
}

