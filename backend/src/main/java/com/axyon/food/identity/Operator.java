package com.axyon.food.identity;

import jakarta.persistence.*;

@Entity
@Table(name = "operator_account")
class Operator {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    long restaurantId;
    String email;
    String passwordHash;
    String displayName = "Responsável";
    String accessRole = "OWNER";
    boolean enabled = true;
    long sessionVersion;

    protected Operator() {}

    Operator(long restaurantId, String email, String passwordHash) {
        this.restaurantId = restaurantId;
        this.email = email;
        this.passwordHash = passwordHash;
    }
}
