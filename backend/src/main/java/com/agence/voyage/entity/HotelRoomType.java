package com.agence.voyage.entity;

import jakarta.persistence.*;
import org.hibernate.annotations.Check;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Entity
@Table(
    name = "hotel_room_types",
    indexes = @Index(name = "idx_room_type_hotel_active", columnList = "hotel_id, active")
)
@Check(constraints = "max_adults >= 1 and max_children >= 0 and total_rooms >= 1 and price_per_night >= 0")
public class HotelRoomType {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "hotel_id", nullable = false)
    private Hotel hotel;

    @Column(nullable = false)
    private String name;

    @Column(length = 2000)
    private String description;

    @Column(name = "max_adults", nullable = false)
    private Integer maxAdults = 2;

    @Column(name = "max_children", nullable = false)
    private Integer maxChildren = 0;

    @Column(name = "total_rooms", nullable = false)
    private Integer totalRooms = 1;

    @Column(name = "price_per_night", nullable = false, precision = 12, scale = 2)
    private BigDecimal pricePerNight = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(name = "meal_plan", length = 30, nullable = false)
    private MealPlan mealPlan = MealPlan.ROOM_ONLY;

    @Column(name = "room_size_sqm")
    private Integer roomSizeSqm;

    @Column(name = "bed_type", length = 100)
    private String bedType;

    @Column(nullable = false)
    private Boolean active = true;

    @ElementCollection
    @CollectionTable(name = "room_amenities", joinColumns = @JoinColumn(name = "room_type_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "amenity", length = 50)
    private Set<RoomAmenity> amenities = new HashSet<>();

    @ElementCollection
    @CollectionTable(name = "room_type_images", joinColumns = @JoinColumn(name = "room_type_id"))
    @Column(name = "image_path")
    private List<String> images = new ArrayList<>();

    @OneToMany(mappedBy = "roomType")
    private List<OfferAvailability> availabilities = new ArrayList<>();

    public HotelRoomType() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Hotel getHotel() { return hotel; }
    public void setHotel(Hotel hotel) { this.hotel = hotel; }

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

    public BigDecimal getPricePerNight() { return pricePerNight; }
    public void setPricePerNight(BigDecimal pricePerNight) { this.pricePerNight = pricePerNight; }

    public MealPlan getMealPlan() { return mealPlan; }
    public void setMealPlan(MealPlan mealPlan) { this.mealPlan = mealPlan; }

    public Integer getRoomSizeSqm() { return roomSizeSqm; }
    public void setRoomSizeSqm(Integer roomSizeSqm) { this.roomSizeSqm = roomSizeSqm; }

    public String getBedType() { return bedType; }
    public void setBedType(String bedType) { this.bedType = bedType; }

    public Boolean getActive() { return active; }
    public void setActive(Boolean active) { this.active = active; }

    public Set<RoomAmenity> getAmenities() { return amenities; }
    public void setAmenities(Set<RoomAmenity> amenities) { this.amenities = amenities; }

    public List<String> getImages() { return images; }
    public void setImages(List<String> images) { this.images = images; }

    public List<OfferAvailability> getAvailabilities() { return availabilities; }
    public void setAvailabilities(List<OfferAvailability> availabilities) { this.availabilities = availabilities; }
}

