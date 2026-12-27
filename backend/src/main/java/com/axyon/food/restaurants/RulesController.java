package com.axyon.food.restaurants;

import com.axyon.food.identity.Member;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/rules")
class RulesController {
    private final Restaurants restaurants;
    RulesController(Restaurants restaurants) { this.restaurants = restaurants; }

    @GetMapping
    BusinessRules rules(@AuthenticationPrincipal Member user) {
        return restaurants.findById(user.restaurantId()).orElseThrow().rules();
    }

    @PutMapping
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void change(@AuthenticationPrincipal Member user, @Valid @RequestBody BusinessRules rules) {
        rules.validate();
        restaurants.findLockedById(user.restaurantId()).orElseThrow().configureRules(rules);
    }
}
