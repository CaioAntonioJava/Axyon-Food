package com.axyon.food.catalog;

import org.springframework.data.repository.Repository;
import java.util.List;

public interface Products extends Repository<Product, Long> {
    Product save(Product product);
    void delete(Product product);
    java.util.Optional<Product> findByIdAndRestaurantId(long id, long restaurantId);
    List<Product> findByRestaurantIdAndAvailableTrueOrderById(long restaurantId);
    List<Product> findByRestaurantIdOrderById(long restaurantId);
}
