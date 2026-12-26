package com.axyon.food.catalog;

import com.axyon.food.identity.Member;
import com.axyon.food.media.Photos;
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

    private final Photos photos;
    CatalogController(Products products, Restaurants restaurants, Photos photos) {
        this.photos = photos;
        this.products = products;
        this.restaurants = restaurants;
    }

    record Form(@NotBlank @Size(max=100) String name, @NotNull @Size(max=300) String description,
                @NotBlank @Size(max=60) String category, @Min(1) @Max(800000) int price,
                @NotNull Boolean available, @Valid Customization options, @Size(max=1000000) String photo) {
        void apply(Product product) {
            product.edit(name.strip(), description.strip(), price, category.strip(), available);
        }
    }

    private void update(long tenant, Product product, Form form) {
        form.apply(product);
        var options = form.options() == null ? product.getOptions() : form.options();
        options.validate(product, products.findByRestaurantIdOrderById(tenant));
        product.options(options);
        product.photo(photos.replace(tenant, product.getPhoto(), form.photo()));
    }

    @GetMapping
    List<Product> list(@AuthenticationPrincipal Member user) {
        return products.findByRestaurantIdOrderById(user.restaurantId());
    }

    @PostMapping
    @Transactional
    @ResponseStatus(HttpStatus.CREATED)
    Product create(@AuthenticationPrincipal Member user, @Valid @RequestBody Form form) {
        restaurants.findLockedById(user.restaurantId()).orElseThrow();
        var product = new Product(user.restaurantId(), form.name(), form.description(), form.price());
        update(user.restaurantId(), product, form);
        return products.save(product);
    }

    @PutMapping("/{id}")
    @Transactional
    Product edit(@AuthenticationPrincipal Member user, @PathVariable long id, @Valid @RequestBody Form form) {
        var product = locked(user.restaurantId(), id);
        update(user.restaurantId(), product, form);
        return product;
    }

    @DeleteMapping("/{id}")
    @Transactional
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void delete(@AuthenticationPrincipal Member user, @PathVariable long id) {
        var product = locked(user.restaurantId(), id);
        if (products.findByRestaurantIdOrderById(user.restaurantId()).stream().anyMatch(p -> p.getOptions().contains(id))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Remova este produto dos combos antes de excluí-lo.");
        }
        photos.replace(user.restaurantId(), product.getPhoto(), "");
        products.delete(product);
    }

    private Product locked(long tenant, long id) {
        restaurants.findLockedById(tenant).orElseThrow();
        return products.findByIdAndRestaurantId(id, tenant)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Produto não encontrado."));
    }
}
