package com.axyon.food.identity;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/team")
class TeamController {
    private final Accounts accounts;
    TeamController(Accounts accounts) { this.accounts = accounts; }

    @GetMapping
    List<Accounts.Entry> team(@AuthenticationPrincipal Member user) {
        return accounts.team(user.restaurantId());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    Accounts.Entry add(@AuthenticationPrincipal Member user, @Valid @RequestBody Accounts.Staff staff) {
        return accounts.saveStaff(user.restaurantId(), null, staff);
    }

    @PutMapping("/{id}")
    Accounts.Entry edit(@AuthenticationPrincipal Member user, @PathVariable long id,
                        @Valid @RequestBody Accounts.Staff staff) {
        return accounts.saveStaff(user.restaurantId(), id, staff);
    }
}
