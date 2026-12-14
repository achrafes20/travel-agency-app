package com.agence.voyage.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/**
 * Ajout au panier d'une offre ({@code offerId}).
 * Pour les hôtels, permet de spécifier le type de chambre, les dates et le nombre de chambres.
 */
public class CartItemRequest {

    @NotNull(message = "Indiquez l'offre à ajouter au panier")
    private Long offerId;

    private Long roomTypeId;

    private LocalDate checkInDate;

    private LocalDate checkOutDate;

    @Min(value = 1, message = "Le nombre de chambres doit être d'au moins 1")
    private Integer rooms;

    @Min(value = 1, message = "La quantité doit être d'au moins 1")
    @Max(value = 99, message = "La quantité ne peut pas dépasser 99")
    private Integer quantity;

    /** Critères de voyage sérialisés en JSON (dates, voyageurs, lieux, classe, etc.). */
    @Size(max = 4000, message = "Les critères de voyage ne peuvent pas dépasser 4000 caractères")
    private String travelCriteria;

    public Long getOfferId() {
        return offerId;
    }

    public void setOfferId(Long offerId) {
        this.offerId = offerId;
    }

    public Long getRoomTypeId() {
        return roomTypeId;
    }

    public void setRoomTypeId(Long roomTypeId) {
        this.roomTypeId = roomTypeId;
    }

    public LocalDate getCheckInDate() {
        return checkInDate;
    }

    public void setCheckInDate(LocalDate checkInDate) {
        this.checkInDate = checkInDate;
    }

    public LocalDate getCheckOutDate() {
        return checkOutDate;
    }

    public void setCheckOutDate(LocalDate checkOutDate) {
        this.checkOutDate = checkOutDate;
    }

    public Integer getRooms() {
        return rooms;
    }

    public void setRooms(Integer rooms) {
        this.rooms = rooms;
    }

    public Integer getQuantity() {
        return quantity;
    }

    public void setQuantity(Integer quantity) {
        this.quantity = quantity;
    }

    public String getTravelCriteria() {
        return travelCriteria;
    }

    public void setTravelCriteria(String travelCriteria) {
        this.travelCriteria = travelCriteria;
    }
}
