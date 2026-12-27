package com.axyon.food.orders;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import com.axyon.food.identity.Member;
import org.springframework.web.server.ResponseStatusException;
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

    @PostMapping("/public/{slug}/discount")
    Quote quote(@PathVariable String slug, @Valid @RequestBody DiscountRequest request) {
        return service.quote(slug, request);
    }

    @PutMapping("/admin/orders/{id}/receipt")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void receive(@AuthenticationPrincipal Member user, @PathVariable long id) {
        service.receive(user.restaurantId(), id);
    }

    @GetMapping("/admin/dashboard")
    Dashboard dashboard(@AuthenticationPrincipal Member user) { return service.dashboard(user); }

    @PutMapping("/admin/settings")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void configure(@AuthenticationPrincipal Member user, @Valid @RequestBody Settings settings) {
        service.configure(user.restaurantId(), settings);
    }

    @PatchMapping("/admin/orders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void change(@AuthenticationPrincipal Member user, @PathVariable long id, @Valid @RequestBody Change change) {
        if (user.kitchen() && (change.cancel() || change.expected() != FoodOrder.Stage.PREPARING)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "A cozinha só pode marcar pedidos como prontos.");
        }
        service.change(user.restaurantId(), id, change);
    }
}
