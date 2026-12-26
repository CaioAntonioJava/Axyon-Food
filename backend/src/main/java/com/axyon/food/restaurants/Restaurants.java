package com.axyon.food.restaurants;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import java.util.Optional;

public interface Restaurants extends JpaRepository<Restaurant, Long> {
    Optional<Restaurant> findBySlug(String slug);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Restaurant> findLockedBySlug(String slug);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Restaurant> findLockedById(long id);
}
