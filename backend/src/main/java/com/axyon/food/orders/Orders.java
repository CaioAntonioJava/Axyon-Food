package com.axyon.food.orders;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.Repository;
import java.util.*;

interface Orders extends Repository<FoodOrder, Long> {
    FoodOrder save(FoodOrder order);

    @EntityGraph(attributePaths = "items")
    List<FoodOrder> findByRestaurantIdOrderByIdDesc(long restaurantId);

    @EntityGraph(attributePaths = "items")
    List<FoodOrder> findByRestaurantIdAndStageInOrderByIdDesc(long restaurantId, List<FoodOrder.Stage> stages);

    Optional<FoodOrder> findByToken(String token);
    long countByRestaurantIdAndCouponAndStageNot(long tenant, String coupon, FoodOrder.Stage ignored);

    @EntityGraph(attributePaths = "items")
    List<FoodOrder> findByRestaurantIdAndCreatedGreaterThanEqualAndCreatedLessThan(long tenant, long start, long end);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<FoodOrder> findByRestaurantIdAndId(long restaurantId, long id);

    interface Occupancy {
        long getSlot();
        int getUsed();
    }

    @Query("""
        select o.slot as slot, count(o) as used from FoodOrder o
        where o.restaurantId = :restaurantId and o.slot >= :start and o.stage <> :ignored
        group by o.slot
        """)
    List<Occupancy> occupancy(long restaurantId, long start, FoodOrder.Stage ignored);
}
