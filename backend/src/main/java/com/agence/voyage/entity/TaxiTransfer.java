package com.agence.voyage.entity;

import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;

@Entity
@DiscriminatorValue("TAXI_TRANSFER")
public class TaxiTransfer extends Offer {

    private String pickupLocation;

    private String dropoffLocation;

    /** Coordonnées GPS du point de prise en charge (optionnelles) : affichées sur la carte et imprimées sur le voucher. */
    private Double pickupLatitude;
    private Double pickupLongitude;
    /** Coordonnées GPS du point de dépose (optionnelles). */
    private Double dropoffLatitude;
    private Double dropoffLongitude;

    private String vehicleType;

    /** Véhicules identiques disponibles (flotte) : plafond de la capacité de chaque période. */
    private Integer fleetSize = 1;

    /** Passagers max par véhicule (hors bébés sur les genoux). */
    private Integer maxPassengers = 4;

    /** Valises max par véhicule. */
    private Integer maxLuggage;

    /** Prix d'un aller-retour par véhicule ; null = 2 × prix du trajet. */
    private Double roundTripPrice;

    /** Durée estimée d'un trajet, en minutes (occupation du véhicule). */
    private Integer tripMinutes = 60;

    /** Attente incluse à la prise en charge (minutes), par exemple en cas de retard d'avion. */
    private Integer waitingMinutes;

    public Integer getFleetSize() { return fleetSize; }
    public void setFleetSize(Integer v) { this.fleetSize = v; }
    public Integer getMaxPassengers() { return maxPassengers; }
    public void setMaxPassengers(Integer v) { this.maxPassengers = v; }
    public Integer getMaxLuggage() { return maxLuggage; }
    public void setMaxLuggage(Integer v) { this.maxLuggage = v; }
    public Double getRoundTripPrice() { return roundTripPrice; }
    public void setRoundTripPrice(Double v) { this.roundTripPrice = v; }
    public Integer getTripMinutes() { return tripMinutes; }
    public void setTripMinutes(Integer v) { this.tripMinutes = v; }
    public Integer getWaitingMinutes() { return waitingMinutes; }
    public void setWaitingMinutes(Integer v) { this.waitingMinutes = v; }

    public String getPickupLocation() {
        return pickupLocation;
    }

    public void setPickupLocation(String pickupLocation) {
        this.pickupLocation = pickupLocation;
    }

    public String getDropoffLocation() {
        return dropoffLocation;
    }

    public void setDropoffLocation(String dropoffLocation) {
        this.dropoffLocation = dropoffLocation;
    }

    public String getVehicleType() {
        return vehicleType;
    }

    public void setVehicleType(String vehicleType) {
        this.vehicleType = vehicleType;
    }

    public Double getPickupLatitude() { return pickupLatitude; }
    public void setPickupLatitude(Double v) { this.pickupLatitude = v; }
    public Double getPickupLongitude() { return pickupLongitude; }
    public void setPickupLongitude(Double v) { this.pickupLongitude = v; }
    public Double getDropoffLatitude() { return dropoffLatitude; }
    public void setDropoffLatitude(Double v) { this.dropoffLatitude = v; }
    public Double getDropoffLongitude() { return dropoffLongitude; }
    public void setDropoffLongitude(Double v) { this.dropoffLongitude = v; }
}
