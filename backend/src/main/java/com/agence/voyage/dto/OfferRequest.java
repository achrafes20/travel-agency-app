package com.agence.voyage.dto;

import com.agence.voyage.entity.OfferType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;

import java.time.LocalDateTime;
import java.util.List;

@com.fasterxml.jackson.annotation.JsonIgnoreProperties(ignoreUnknown = true)
public class OfferRequest {

    @NotNull(message = "Le type d'offre est obligatoire")
    private OfferType type;

    @NotBlank(message = "Le titre est obligatoire")
    @Size(max = 200, message = "Le titre ne doit pas dépasser 200 caractères")
    private String title;

    @Size(max = 2000, message = "La description ne doit pas dépasser 2000 caractères")
    private String description;

    @NotNull(message = "Le prix de base est obligatoire")
    @PositiveOrZero(message = "Le prix de base doit être positif")
    private Double basePrice;

    @PositiveOrZero(message = "Le stock doit être positif")
    private Integer stock;

    @Valid
    private List<AvailabilityInput> availabilities;

    private String checkInTime;
    private String checkOutTime;
    private String cancellationPolicy;
    private String childPolicy;
    private java.util.Set<com.agence.voyage.entity.HotelAmenity> hotelAmenities;
    private List<RoomTypeInput> roomTypes;

    public static class RoomTypeInput {
        private Long id;
        private String name;
        private String description;
        private Integer maxAdults = 2;
        private Integer maxChildren = 0;
        private Integer totalRooms = 1;
        private java.math.BigDecimal pricePerNight;
        private com.agence.voyage.entity.MealPlan mealPlan = com.agence.voyage.entity.MealPlan.ROOM_ONLY;
        private Integer roomSizeSqm;
        private String bedType;
        private Boolean active = true;
        private java.util.Set<com.agence.voyage.entity.RoomAmenity> amenities;
        private List<String> images;
        private List<AvailabilityInput> availabilities;

        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }
        public Integer getMaxAdults() { return maxAdults; }
        public void setMaxAdults(Integer maxAdults) { this.maxAdults = maxAdults; }
        public Integer getMaxChildren() { return maxChildren; }
        public void setMaxChildren(Integer maxChildren) { this.maxChildren = maxChildren; }
        public Integer getTotalRooms() { return totalRooms; }
        public void setTotalRooms(Integer totalRooms) { this.totalRooms = totalRooms; }
        public java.math.BigDecimal getPricePerNight() { return pricePerNight; }
        public void setPricePerNight(java.math.BigDecimal pricePerNight) { this.pricePerNight = pricePerNight; }
        public com.agence.voyage.entity.MealPlan getMealPlan() { return mealPlan; }
        public void setMealPlan(com.agence.voyage.entity.MealPlan mealPlan) { this.mealPlan = mealPlan; }
        public Integer getRoomSizeSqm() { return roomSizeSqm; }
        public void setRoomSizeSqm(Integer roomSizeSqm) { this.roomSizeSqm = roomSizeSqm; }
        public String getBedType() { return bedType; }
        public void setBedType(String bedType) { this.bedType = bedType; }
        public Boolean getActive() { return active; }
        public void setActive(Boolean active) { this.active = active; }
        public java.util.Set<com.agence.voyage.entity.RoomAmenity> getAmenities() { return amenities; }
        public void setAmenities(java.util.Set<com.agence.voyage.entity.RoomAmenity> amenities) { this.amenities = amenities; }
        public List<String> getImages() { return images; }
        public void setImages(List<String> images) { this.images = images; }
        public List<AvailabilityInput> getAvailabilities() { return availabilities; }
        public void setAvailabilities(List<AvailabilityInput> availabilities) { this.availabilities = availabilities; }
    }

    public static class AvailabilityInput {
        /** Identifiant d'une période existante (modification) ; absent pour une nouvelle période. */
        private Long id;
        @NotNull private LocalDateTime startAt;
        @NotNull private LocalDateTime endAt;
        @NotNull @jakarta.validation.constraints.PositiveOrZero private Integer capacity;
        private java.math.BigDecimal customPricePerNight;
        private Integer minStayNights;
        public Long getId() { return id; }
        public void setId(Long id) { this.id = id; }
        public LocalDateTime getStartAt() { return startAt; }
        public void setStartAt(LocalDateTime startAt) { this.startAt = startAt; }
        public LocalDateTime getEndAt() { return endAt; }
        public void setEndAt(LocalDateTime endAt) { this.endAt = endAt; }
        public Integer getCapacity() { return capacity; }
        public void setCapacity(Integer capacity) { this.capacity = capacity; }
        public java.math.BigDecimal getCustomPricePerNight() { return customPricePerNight; }
        public void setCustomPricePerNight(java.math.BigDecimal customPricePerNight) { this.customPricePerNight = customPricePerNight; }
        public Integer getMinStayNights() { return minStayNights; }
        public void setMinStayNights(Integer minStayNights) { this.minStayNights = minStayNights; }
    }

    private Boolean allowsPayOnArrival;
    private Integer freeCancellationHours;
    private Double childPrice;
    private Double infantPrice;
    public Integer getFreeCancellationHours() { return freeCancellationHours; }
    public void setFreeCancellationHours(Integer freeCancellationHours) { this.freeCancellationHours = freeCancellationHours; }
    public Double getChildPrice() { return childPrice; }
    public void setChildPrice(Double childPrice) { this.childPrice = childPrice; }
    public Double getInfantPrice() { return infantPrice; }
    public void setInfantPrice(Double infantPrice) { this.infantPrice = infantPrice; }

    private Boolean active;

    private List<String> images;

    private Long cityId;

    @Size(max = 120, message = "Le nom de la ville ne doit pas dépasser 120 caractères")
    private String cityName;

    private Double cityLatitude;

    private Double cityLongitude;

    @Size(max = 100, message = "Le nom du pays ne doit pas dépasser 100 caractères")
    private String cityCountry;

    private String cityCountryCode;

    private Boolean cityHasAirport;

    // Ignoré par l'API : le fournisseur est l'utilisateur authentifié (renseigné par OfferController).
    private Long supplierId;

    private String airline;

    private String flightNumber;

    private String departureAirport;

    private String arrivalAirport;

    private LocalDateTime departureDateTime;

    private LocalDateTime arrivalDateTime;
    private Boolean roundTrip;
    private LocalDateTime returnDepartureDateTime;
    private LocalDateTime returnArrivalDateTime;
    private String cabinClass;
    private String baggageAllowance;
    private Integer stops;

    private Integer stars;

    private String roomType;

    private String address;

    private String brand;

    private String model;

    private String transmission;

    private Integer seats;

    private String meetingPoint;
    private String includedItems;
    private String excludedItems;
    private String guideLanguages;
    private String difficulty;
    private Integer minParticipants;
    public String getMeetingPoint() { return meetingPoint; }
    public void setMeetingPoint(String v) { this.meetingPoint = v; }
    public String getIncludedItems() { return includedItems; }
    public void setIncludedItems(String v) { this.includedItems = v; }
    public String getExcludedItems() { return excludedItems; }
    public void setExcludedItems(String v) { this.excludedItems = v; }
    public String getGuideLanguages() { return guideLanguages; }
    public void setGuideLanguages(String v) { this.guideLanguages = v; }
    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String v) { this.difficulty = v; }
    public Integer getMinParticipants() { return minParticipants; }
    public void setMinParticipants(Integer v) { this.minParticipants = v; }

    private Integer maxPassengers;
    private Integer maxLuggage;
    private Double roundTripPrice;
    private Integer tripMinutes;
    private Integer waitingMinutes;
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

    private Integer fleetSize;
    private String category;
    private String fuelType;
    private Boolean airConditioning;
    private Integer doors;
    private Integer luggage;
    private Integer mileageLimitKm;
    private Double depositAmount;
    private String insurance;
    private Integer minimumRentalDays;
    private Double oneWayFee;
    public Integer getFleetSize() { return fleetSize; }
    public void setFleetSize(Integer v) { this.fleetSize = v; }
    public String getCategory() { return category; }
    public void setCategory(String v) { this.category = v; }
    public String getFuelType() { return fuelType; }
    public void setFuelType(String v) { this.fuelType = v; }
    public Boolean getAirConditioning() { return airConditioning; }
    public void setAirConditioning(Boolean v) { this.airConditioning = v; }
    public Integer getDoors() { return doors; }
    public void setDoors(Integer v) { this.doors = v; }
    public Integer getLuggage() { return luggage; }
    public void setLuggage(Integer v) { this.luggage = v; }
    public Integer getMileageLimitKm() { return mileageLimitKm; }
    public void setMileageLimitKm(Integer v) { this.mileageLimitKm = v; }
    public Double getDepositAmount() { return depositAmount; }
    public void setDepositAmount(Double v) { this.depositAmount = v; }
    public String getInsurance() { return insurance; }
    public void setInsurance(String v) { this.insurance = v; }
    public Integer getMinimumRentalDays() { return minimumRentalDays; }
    public void setMinimumRentalDays(Integer v) { this.minimumRentalDays = v; }
    public Double getOneWayFee() { return oneWayFee; }
    public void setOneWayFee(Double v) { this.oneWayFee = v; }

    private Boolean allowsDifferentDropoff;

    private Integer minimumDriverAge;

    private Integer maximumDriverAge;

    private String pickupLocation;

    private String dropoffLocation;

    private List<String> dropoffLocations;

    /** Coordonnées GPS optionnelles pour un transfert : la carte client les affiche et le voucher expose un lien geo:. */
    private Double pickupLatitude;
    private Double pickupLongitude;
    private Double dropoffLatitude;
    private Double dropoffLongitude;

    private String vehicleType;

    private Integer durationHours;

    private Boolean includesGuide;

    private Boolean includesTransport;

    private String itinerary;


    public OfferType getType() {
        return type;
    }

    public void setType(OfferType type) {
        this.type = type;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Double getBasePrice() {
        return basePrice;
    }

    public void setBasePrice(Double basePrice) {
        this.basePrice = basePrice;
    }

    public Integer getStock() {
        return stock;
    }

    public void setStock(Integer stock) {
        this.stock = stock;
    }

    public List<AvailabilityInput> getAvailabilities() { return availabilities; }
    public void setAvailabilities(List<AvailabilityInput> availabilities) { this.availabilities = availabilities; }

    public Boolean getAllowsPayOnArrival() {
        return allowsPayOnArrival;
    }

    public void setAllowsPayOnArrival(Boolean allowsPayOnArrival) {
        this.allowsPayOnArrival = allowsPayOnArrival;
    }

    public Boolean getActive() {
        return active;
    }

    public void setActive(Boolean active) {
        this.active = active;
    }

    public List<String> getImages() {
        return images;
    }

    public void setImages(List<String> images) {
        this.images = images;
    }

    public Long getCityId() {
        return cityId;
    }

    public void setCityId(Long cityId) {
        this.cityId = cityId;
    }

    public String getCityName() {
        return cityName;
    }

    public void setCityName(String cityName) {
        this.cityName = cityName;
    }

    public Double getCityLatitude() {
        return cityLatitude;
    }

    public void setCityLatitude(Double cityLatitude) {
        this.cityLatitude = cityLatitude;
    }

    public Double getCityLongitude() {
        return cityLongitude;
    }

    public void setCityLongitude(Double cityLongitude) {
        this.cityLongitude = cityLongitude;
    }

    public String getCityCountry() {
        return cityCountry;
    }

    public void setCityCountry(String cityCountry) {
        this.cityCountry = cityCountry;
    }

    public String getCityCountryCode() {
        return cityCountryCode;
    }

    public void setCityCountryCode(String cityCountryCode) {
        this.cityCountryCode = cityCountryCode;
    }

    public Boolean getCityHasAirport() {
        return cityHasAirport;
    }

    public void setCityHasAirport(Boolean cityHasAirport) {
        this.cityHasAirport = cityHasAirport;
    }

    public Long getSupplierId() {
        return supplierId;
    }

    public void setSupplierId(Long supplierId) {
        this.supplierId = supplierId;
    }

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
    public String getBaggageAllowance() { return baggageAllowance; }
    public void setBaggageAllowance(String baggageAllowance) { this.baggageAllowance = baggageAllowance; }
    public Integer getStops() { return stops; }
    public void setStops(Integer stops) { this.stops = stops; }
    public String getCabinClass() { return cabinClass; }
    public void setCabinClass(String cabinClass) { this.cabinClass = cabinClass; }

    public Integer getStars() {
        return stars;
    }

    public void setStars(Integer stars) {
        this.stars = stars;
    }

    public String getRoomType() {
        return roomType;
    }

    public void setRoomType(String roomType) {
        this.roomType = roomType;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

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

    public Boolean getAllowsDifferentDropoff() { return allowsDifferentDropoff; }
    public void setAllowsDifferentDropoff(Boolean allowsDifferentDropoff) { this.allowsDifferentDropoff = allowsDifferentDropoff; }
    public Integer getMinimumDriverAge() { return minimumDriverAge; }
    public void setMinimumDriverAge(Integer minimumDriverAge) { this.minimumDriverAge = minimumDriverAge; }
    public Integer getMaximumDriverAge() { return maximumDriverAge; }
    public void setMaximumDriverAge(Integer maximumDriverAge) { this.maximumDriverAge = maximumDriverAge; }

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

    public List<String> getDropoffLocations() { return dropoffLocations; }
    public void setDropoffLocations(List<String> dropoffLocations) { this.dropoffLocations = dropoffLocations; }

    public Double getPickupLatitude() { return pickupLatitude; }
    public void setPickupLatitude(Double v) { this.pickupLatitude = v; }
    public Double getPickupLongitude() { return pickupLongitude; }
    public void setPickupLongitude(Double v) { this.pickupLongitude = v; }
    public Double getDropoffLatitude() { return dropoffLatitude; }
    public void setDropoffLatitude(Double v) { this.dropoffLatitude = v; }
    public Double getDropoffLongitude() { return dropoffLongitude; }
    public void setDropoffLongitude(Double v) { this.dropoffLongitude = v; }

    public String getVehicleType() {
        return vehicleType;
    }

    public void setVehicleType(String vehicleType) {
        this.vehicleType = vehicleType;
    }

    public Integer getDurationHours() {
        return durationHours;
    }

    public void setDurationHours(Integer durationHours) {
        this.durationHours = durationHours;
    }

    public Boolean getIncludesGuide() {
        return includesGuide;
    }

    public void setIncludesGuide(Boolean includesGuide) {
        this.includesGuide = includesGuide;
    }

    public Boolean getIncludesTransport() {
        return includesTransport;
    }

    public void setIncludesTransport(Boolean includesTransport) {
        this.includesTransport = includesTransport;
    }

    public String getItinerary() {
        return itinerary;
    }

    public void setItinerary(String itinerary) {
        this.itinerary = itinerary;
    }

    public String getCheckInTime() { return checkInTime; }
    public void setCheckInTime(String checkInTime) { this.checkInTime = checkInTime; }

    public String getCheckOutTime() { return checkOutTime; }
    public void setCheckOutTime(String checkOutTime) { this.checkOutTime = checkOutTime; }

    public String getCancellationPolicy() { return cancellationPolicy; }
    public void setCancellationPolicy(String cancellationPolicy) { this.cancellationPolicy = cancellationPolicy; }

    public String getChildPolicy() { return childPolicy; }
    public void setChildPolicy(String childPolicy) { this.childPolicy = childPolicy; }

    public java.util.Set<com.agence.voyage.entity.HotelAmenity> getHotelAmenities() { return hotelAmenities; }
    public void setHotelAmenities(java.util.Set<com.agence.voyage.entity.HotelAmenity> hotelAmenities) { this.hotelAmenities = hotelAmenities; }

    public List<RoomTypeInput> getRoomTypes() { return roomTypes; }
    public void setRoomTypes(List<RoomTypeInput> roomTypes) { this.roomTypes = roomTypes; }
}
