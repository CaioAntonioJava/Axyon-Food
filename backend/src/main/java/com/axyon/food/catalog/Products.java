package com.axyon.food.catalog;

import org.springframework.data.repository.Repository;
import java.util.List;

public interface Products extends Repository<Product, Long> {
    Product save(Product product);
    void delete(Product product);
    java.util.Optional<Product> findByIdAndRestaurantId(long id, long restaurantId);
    List<Product> findByRestaurantIdAndAvailableTrueOrderById(long restaurantId);
    default List<Product> sellable(long tenant) {
        var available = findByRestaurantIdAndAvailableTrueOrderById(tenant);
        var singles = available.stream().filter(p -> p.getOptions().combo().isEmpty())
            .map(Product::getId).collect(java.util.stream.Collectors.toSet());
        return available.stream().filter(p -> p.getOptions().combo().stream()
            .allMatch(part -> singles.contains(part.productId()))).toList();
    }
    List<Product> findByRestaurantIdOrderById(long restaurantId);
}
