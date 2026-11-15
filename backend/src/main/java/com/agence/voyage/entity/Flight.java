package com.agence.voyage.entity;

import jakarta.persistence.DiscriminatorValue;
import jakarta.persistence.Entity;

import java.time.LocalDateTime;

@Entity
@DiscriminatorValue("FLIGHT")
public class Flight extends Offer {

    private String airline;

    private String flightNumber;

    private String departureAirport;

    private String arrivalAirport;

    private LocalDateTime departureDateTime;

    private LocalDateTime arrivalDateTime;
    private Boolean roundTrip = false;
    private LocalDateTime returnDepartureDateTime;
    private LocalDateTime returnArrivalDateTime;
    private String cabinClass;
    /** Bagages inclus, ex. « 1 bagage cabine 10 kg + 1 bagage en soute 23 kg ». */
    @jakarta.persistence.Column(length = 160)
    private String baggageAllowance;
    /** Prix d'un billet enfant (2 à 11 ans) ; null = prix adulte. */
    private Double childPrice;
    /** Prix d'un bébé (moins de 2 ans, sans siège) ; null = gratuit. */
    private Double infantPrice;
    public Double getChildPrice() { return childPrice; }
    public void setChildPrice(Double childPrice) { this.childPrice = childPrice; }
    public Double getInfantPrice() { return infantPrice; }
    public void setInfantPrice(Double infantPrice) { this.infantPrice = infantPrice; }
    /** Nombre d’escales (0 = vol direct). */
    private Integer stops = 0;

    public String getBaggageAllowance() { return baggageAllowance; }
    public void setBaggageAllowance(String baggageAllowance) { this.baggageAllowance = baggageAllowance; }
    public Integer getStops() { return stops; }
    public void setStops(Integer stops) { this.stops = stops; }

    public String getAirline() {
        return airline;
    }

    public void setAirline(String airline) {
        this.airline = airline;
    }

    public String getFlightNumber() {
        return flightNumber;
    }

    public void setFlightNumber(String flightNumber) {
        this.flightNumber = flightNumber;
    }

    public String getDepartureAirport() {
        return departureAirport;
    }

    public void setDepartureAirport(String departureAirport) {
        this.departureAirport = departureAirport;
    }

    public String getArrivalAirport() {
        return arrivalAirport;
    }

    public void setArrivalAirport(String arrivalAirport) {
        this.arrivalAirport = arrivalAirport;
    }

    public LocalDateTime getDepartureDateTime() {
        return departureDateTime;
    }

    public void setDepartureDateTime(LocalDateTime departureDateTime) {
        this.departureDateTime = departureDateTime;
    }

    public LocalDateTime getArrivalDateTime() {
        return arrivalDateTime;
    }

    public void setArrivalDateTime(LocalDateTime arrivalDateTime) {
        this.arrivalDateTime = arrivalDateTime;
    }
    public Boolean getRoundTrip() { return roundTrip; }
    public void setRoundTrip(Boolean roundTrip) { this.roundTrip = roundTrip; }
    public LocalDateTime getReturnDepartureDateTime() { return returnDepartureDateTime; }
    public void setReturnDepartureDateTime(LocalDateTime value) { this.returnDepartureDateTime = value; }
    public LocalDateTime getReturnArrivalDateTime() { return returnArrivalDateTime; }
    public void setReturnArrivalDateTime(LocalDateTime value) { this.returnArrivalDateTime = value; }
    public String getCabinClass() { return cabinClass; }
    public void setCabinClass(String cabinClass) { this.cabinClass = cabinClass; }
}
