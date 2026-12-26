package com.axyon.food.orders;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import static com.axyon.food.orders.OrderService.*;

@RestController
@RequestMapping("/api/v1")
class OrderController {
    private final OrderService service;

    OrderController(OrderService service) { this.service = service; }

    @GetMapping("/public/{slug}/menu")
    Menu menu(@PathVariable String slug) { return service.menu(slug); }

    @PostMapping("/public/{slug}/orders")
    @ResponseStatus(HttpStatus.CREATED)
    Map<String, String> place(@PathVariable String slug, @Valid @RequestBody Request request) {
        return Map.of("token", service.place(slug, request));
    }

    @GetMapping("/public/track/{token}")
    Tracking track(@PathVariable String token) { return service.track(token); }

    @GetMapping("/admin/dashboard")
    Dashboard dashboard(@AuthenticationPrincipal Jwt jwt) { return service.dashboard(tenant(jwt)); }

    @PutMapping("/admin/settings")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void configure(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Settings settings) {
        service.configure(tenant(jwt), settings);
    }

    @PatchMapping("/admin/orders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void change(@AuthenticationPrincipal Jwt jwt, @PathVariable long id, @Valid @RequestBody Change change) {
        service.change(tenant(jwt), id, change);
    }

    private long tenant(Jwt jwt) { return ((Number) jwt.getClaim("restaurant")).longValue(); }
}
