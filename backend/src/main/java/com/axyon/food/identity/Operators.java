package com.axyon.food.identity;

import org.springframework.data.repository.Repository;
import java.util.Optional;
import java.util.List;

interface Operators extends Repository<Operator, Long> {
    Operator save(Operator operator);
    Optional<Operator> findByEmail(String email);
    Optional<Operator> findByIdAndRestaurantId(long id, long restaurantId);
    List<Operator> findByRestaurantIdOrderById(long restaurantId);
}
