package com.axyon.food.catalog;

import com.axyon.food.identity.Member;
import com.axyon.food.restaurants.Restaurants;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/products")
class CatalogController {
    private final Products products;
    private final Restaurants restaurants;

    CatalogController(Products products, Restaurants restaurants) {
        this.products = products;
        this.restaurants = restaurants;
    }

    record Form(@NotBlank @Size(max=100) String name, @NotNull @Size(max=300) String description,
                @NotBlank @Size(max=60) String category, @Min(1) @Max(800000) int price,
                @NotNull Boolean available) {
        void apply(Product product) {
            product.edit(name.strip(), description.strip(), price, category.strip(), available);
        }
    }

    @GetMapping
    List<Product> list(@AuthenticationPrincipal Member user) {
        return products.findByRestaurantIdOrderById(user.restaurantId());
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    Product create(@AuthenticationPrincipal Member user, @Valid @RequestBody Form form) {
        var product = new Product(user.restaurantId(), form.name(), form.description(), form.price());
        form.apply(product);
        return products.save(product);
    }

    @PutMapping("/{id}")
    @Transactional
    Product edit(@AuthenticationPrincipal Member user, @PathVariable long id, @Valid @RequestBody Form form) {
        var product = locked(user.restaurantId(), id);
        form.apply(product);
        return product;
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Member user, @PathVariable long id) {
        products.delete(locked(user.restaurantId(), id));
    }

    private Product locked(long tenant, long id) {
        restaurants.findLockedById(tenant).orElseThrow();
        return products.findByIdAndRestaurantId(id, tenant)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Produto não encontrado."));
    }
}
