package com.agence.voyage.entity;

import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.JoinColumn;
import java.util.ArrayList;
import java.util.List;

@Entity
@DiscriminatorValue("CAR")
public class Car extends Offer {

    private String brand;

    private String model;

    private String transmission;

    private Integer seats;

    @Column(name = "car_pickup_location")
    private String pickupLocation;

    @ElementCollection
    @CollectionTable(name = "car_dropoff_locations", joinColumns = @JoinColumn(name = "offer_id"))
    @Column(name = "location", nullable = false)
    private List<String> dropoffLocations = new ArrayList<>();

    private Boolean allowsDifferentDropoff = false;

    private Integer minimumDriverAge = 21;

    private Integer maximumDriverAge = 75;

    /** Nombre de véhicules identiques proposés (flotte) : plafond de la capacité de chaque période. */
    private Integer fleetSize = 1;

    /** Citadine, compacte, SUV, monospace, 4x4, utilitaire, luxe. */
    private String category;

    /** Essence, diesel, hybride, électrique. */
    private String fuelType;

    private Boolean airConditioning = true;

    private Integer doors;

    /** Nombre de valises. */
    private Integer luggage;

    /** Kilométrage inclus par jour ; null = illimité. */
    private Integer mileageLimitKm;

    /** Caution bloquée à la prise en charge (MAD). */
    private Double depositAmount;

    /** Assurance incluse (texte libre : franchise, tous risques...). */
    @Column(length = 500)
    private String insurance;

    /** Durée minimale de location, en jours. */
    private Integer minimumRentalDays = 1;

    /** Supplément par véhicule pour une restitution dans un autre lieu (MAD). */
    private Double oneWayFee;

    public String getBrand() {
        return brand;
    }

    public void setBrand(String brand) {
        this.brand = brand;
    }

    public String getModel() {
        return model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public String getTransmission() {
        return transmission;
    }

    public void setTransmission(String transmission) {
        this.transmission = transmission;
    }

    public Integer getSeats() {
        return seats;
    }

    public void setSeats(Integer seats) {
        this.seats = seats;
    }

    public String getPickupLocation() { return pickupLocation; }
    public void setPickupLocation(String pickupLocation) { this.pickupLocation = pickupLocation; }
    public List<String> getDropoffLocations() { return dropoffLocations; }
    public void setDropoffLocations(List<String> dropoffLocations) { this.dropoffLocations = dropoffLocations == null ? new ArrayList<>() : new ArrayList<>(dropoffLocations); }
    public Boolean getAllowsDifferentDropoff() { return allowsDifferentDropoff; }
    public void setAllowsDifferentDropoff(Boolean allowsDifferentDropoff) { this.allowsDifferentDropoff = allowsDifferentDropoff; }
    public Integer getMinimumDriverAge() { return minimumDriverAge; }
    public void setMinimumDriverAge(Integer minimumDriverAge) { this.minimumDriverAge = minimumDriverAge; }
    public Integer getMaximumDriverAge() { return maximumDriverAge; }
    public void setMaximumDriverAge(Integer maximumDriverAge) { this.maximumDriverAge = maximumDriverAge; }
    public Integer getFleetSize() { return fleetSize; }
    public void setFleetSize(Integer fleetSize) { this.fleetSize = fleetSize; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getFuelType() { return fuelType; }
    public void setFuelType(String fuelType) { this.fuelType = fuelType; }
    public Boolean getAirConditioning() { return airConditioning; }
    public void setAirConditioning(Boolean airConditioning) { this.airConditioning = airConditioning; }
    public Integer getDoors() { return doors; }
    public void setDoors(Integer doors) { this.doors = doors; }
    public Integer getLuggage() { return luggage; }
    public void setLuggage(Integer luggage) { this.luggage = luggage; }
    public Integer getMileageLimitKm() { return mileageLimitKm; }
    public void setMileageLimitKm(Integer mileageLimitKm) { this.mileageLimitKm = mileageLimitKm; }
    public Double getDepositAmount() { return depositAmount; }
    public void setDepositAmount(Double depositAmount) { this.depositAmount = depositAmount; }
    public String getInsurance() { return insurance; }
    public void setInsurance(String insurance) { this.insurance = insurance; }
    public Integer getMinimumRentalDays() { return minimumRentalDays; }
    public void setMinimumRentalDays(Integer minimumRentalDays) { this.minimumRentalDays = minimumRentalDays; }
    public Double getOneWayFee() { return oneWayFee; }
    public void setOneWayFee(Double oneWayFee) { this.oneWayFee = oneWayFee; }
}
