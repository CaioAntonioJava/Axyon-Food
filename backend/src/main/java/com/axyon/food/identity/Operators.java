package com.axyon.food.identity;

import org.springframework.data.repository.Repository;
import java.util.Optional;

interface Operators extends Repository<Operator, Long> {
    Operator save(Operator operator);
    Optional<Operator> findByEmail(String email);
}
