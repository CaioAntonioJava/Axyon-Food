package com.axyon.food.catalog;

import org.springframework.data.repository.Repository;
import java.util.List;

public interface Products extends Repository<Product, Long> {
    Product save(Product product);
    List<Product> findByRestaurantIdOrderById(long restaurantId);
}
