package com.axyon.food.catalog;

import jakarta.persistence.*;

@Entity
public class Product {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private long restaurantId;
    private String name;
    private String description;
    private int price;
    private String category = "Geral";
    private boolean available = true;
    private String photo;
    @Convert(converter = Customization.Storage.class)
    @Column(length=10000)
    private Customization customization = Customization.EMPTY;

    protected Product() {}

    public Product(long restaurantId, String name, String description, int price) {
        this.restaurantId = restaurantId;
        this.name = name;
        this.description = description;
        this.price = price;
    }

    public Product(long restaurantId, String name, String description, int price, String category) {
        this(restaurantId, name, description, price);
        this.category = category;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public int getPrice() { return price; }
    public String getCategory() { return category; }
    public boolean isAvailable() { return available; }
    public String getPhoto() { return photo; }
    void photo(String photo) { this.photo = photo; }
    public Customization getOptions() { return customization == null ? Customization.EMPTY : customization; }
    void options(Customization options) { this.customization = options; }

    void edit(String name, String description, int price, String category, boolean available) {
        this.name = name;
        this.description = description;
        this.price = price;
        this.category = category;
        this.available = available;
    }
}
