package com.axyon.food.restaurants;

import jakarta.persistence.*;

@Entity
public class Restaurant {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String slug;
    private String name;
    private int capacity;
    private boolean paused;
    private int deliveryFee;
    @Convert(converter = BusinessRules.Storage.class)
    @Column(length = 12000)
    private BusinessRules businessRules;

    public BusinessRules rules() { return businessRules == null ? BusinessRules.DEFAULT : businessRules; }
    public void configureRules(BusinessRules rules) { businessRules = rules; }
    private String accent = "#cb411b";
    private String tagline = "";
    private String logo;

    public String accent() { return accent; }
    public String tagline() { return tagline; }
    public String logo() { return logo; }
    public void brand(String accent, String tagline, String logo) {
        if (accent != null) this.accent = accent;
        if (tagline != null) this.tagline = tagline.strip();
        this.logo = logo;
    }

    protected Restaurant() {}

    public Restaurant(String slug, String name, int deliveryFee) {
        this.slug = slug;
        this.name = name;
        this.deliveryFee = deliveryFee;
        this.capacity = 12;
    }

    public void configure(int capacity, boolean paused) {
        this.capacity = capacity;
        this.paused = paused;
    }

    public Long id() { return id; }
    public void updateProfile(String name, Integer deliveryFee) {
        if (name != null) this.name = name.strip();
        if (deliveryFee != null) this.deliveryFee = deliveryFee;
    }
    public String slug() { return slug; }
    public String name() { return name; }
    public int capacity() { return capacity; }
    public boolean paused() { return paused; }
    public int deliveryFee() { return deliveryFee; }
}
