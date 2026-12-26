package com.axyon.food.identity;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import com.axyon.food.restaurants.*;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service
public class Accounts {
    private final Operators operators;
    private final BCryptPasswordEncoder passwords;
    private final Restaurants restaurants;

    Accounts(Operators operators, BCryptPasswordEncoder passwords, Restaurants restaurants) {
        this.operators = operators;
        this.passwords = passwords;
        this.restaurants = restaurants;
    }

    public void register(long restaurant, String email, String password) {
        operators.save(new Operator(restaurant, email, passwords.encode(password)));
    }

    record Registration(@NotBlank @Size(max=100) String restaurant,
                        @NotBlank @Size(min=3,max=70) @Pattern(regexp="[a-z0-9]+(-[a-z0-9]+)*") String slug,
                        @NotBlank @Size(max=80) String name,
                        @NotBlank @Email @Size(max=180) String email,
                        @NotBlank @Size(min=12,max=72) String password,
                        @NotNull @Min(0) @Max(100000) Integer deliveryFee) {}

    record Staff(@NotBlank @Size(max=80) String name, @NotBlank @Email @Size(max=180) String email,
                 @NotNull @Pattern(regexp="COUNTER|KITCHEN") String role,
                 @NotNull Boolean enabled, @Size(max=72) String password) {}

    record Entry(long id, String name, String email, String role, boolean enabled) {
        Entry(Operator o) { this(o.id, o.displayName, o.email, o.accessRole, o.enabled); }
    }

    @Transactional
    Operator createRestaurant(Registration r) {
        if (Set.of("acompanhar", "api", "admin", "login", "cadastro").contains(r.slug())
                || restaurants.findBySlug(r.slug()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Esse link não está disponível.");
        }
        var restaurant = restaurants.save(new Restaurant(r.slug(), r.restaurant().strip(), r.deliveryFee()));
        var owner = new Operator(restaurant.id(), r.email().toLowerCase(Locale.ROOT), hash(r.password()));
        owner.displayName = r.name().strip();
        return operators.save(owner);
    }

    List<Entry> team(long tenant) {
        return operators.findByRestaurantIdOrderById(tenant).stream().map(Entry::new).toList();
    }

    @Transactional
    Entry saveStaff(long tenant, Long id, Staff staff) {
        var member = id == null ? new Operator() : operators.findByIdAndRestaurantId(id, tenant)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuário não encontrado."));
        if (id != null && member.accessRole.equals("OWNER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "O titular não pode ser alterado aqui.");
        }
        if (id == null || (staff.password() != null && !staff.password().isEmpty())) {
            member.passwordHash = hash(staff.password());
        }
        member.restaurantId = tenant;
        member.email = staff.email().toLowerCase(Locale.ROOT);
        member.displayName = staff.name().strip();
        member.accessRole = staff.role();
        member.enabled = staff.enabled();
        member.sessionVersion++;
        return new Entry(operators.save(member));
    }

    private String hash(String password) {
        if (password == null || password.isBlank() || password.length() < 12 ||
                password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Use ao menos 12 caracteres e até 72 bytes na senha.");
        }
        return passwords.encode(password);
    }
}
