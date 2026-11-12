package com.agence.voyage.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Entity
@DiscriminatorValue("HOTEL")
public class Hotel extends Offer {

    private Integer stars;

    @Deprecated
    private String roomType;

    private String address;

    @Column(name = "latitude", precision = 10, scale = 8)
    private BigDecimal latitude;

    @Column(name = "longitude", precision = 11, scale = 8)
    private BigDecimal longitude;

    @Column(name = "check_in_time")
    private LocalTime checkInTime;

    @Column(name = "check_out_time")
    private LocalTime checkOutTime;

    @Column(name = "cancellation_notes", length = 1000)
    private String cancellationNotes;

    @Column(name = "children_policy", length = 1000)
    private String childrenPolicy;

    @OneToMany(mappedBy = "hotel", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<HotelRoomType> roomTypes = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "hotel_amenities", joinColumns = @JoinColumn(name = "hotel_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "amenity", length = 50)
    private Set<HotelAmenity> amenities = new HashSet<>();

    public Integer getStars() { return stars; }
    public void setStars(Integer stars) { this.stars = stars; }

    public String getRoomType() { return roomType; }
    public void setRoomType(String roomType) { this.roomType = roomType; }

    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }

    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }

    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }

    public LocalTime getCheckInTime() { return checkInTime; }
    public void setCheckInTime(LocalTime checkInTime) { this.checkInTime = checkInTime; }

    public LocalTime getCheckOutTime() { return checkOutTime; }
    public void setCheckOutTime(LocalTime checkOutTime) { this.checkOutTime = checkOutTime; }

    public String getCancellationNotes() { return cancellationNotes; }
    public void setCancellationNotes(String cancellationNotes) { this.cancellationNotes = cancellationNotes; }

    public String getChildrenPolicy() { return childrenPolicy; }
    public void setChildrenPolicy(String childrenPolicy) { this.childrenPolicy = childrenPolicy; }

    public List<HotelRoomType> getRoomTypes() { return roomTypes; }
    public void setRoomTypes(List<HotelRoomType> roomTypes) { this.roomTypes = roomTypes; }

    public Set<HotelAmenity> getAmenities() { return amenities; }
    public void setAmenities(Set<HotelAmenity> amenities) { this.amenities = amenities; }

    /**
     * Synchronise le prix d'appel (base_price) de l'hôtel avec le prix minimum par nuit
     * parmi ses types de chambre actifs.
     */
    public void syncBasePrice() {
        if (roomTypes != null && !roomTypes.isEmpty()) {
            roomTypes.stream()
                    .filter(r -> Boolean.TRUE.equals(r.getActive()) && r.getPricePerNight() != null)
                    .map(HotelRoomType::getPricePerNight)
                    .min(Comparator.naturalOrder())
                    .ifPresent(min -> setBasePrice(min.doubleValue()));
        }
    }
}
