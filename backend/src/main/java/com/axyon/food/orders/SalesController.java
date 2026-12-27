package com.axyon.food.orders;

import com.axyon.food.identity.Member;
import com.axyon.food.restaurants.BusinessRules;
import java.time.*;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/admin/sales")
class SalesController {
    private final Orders orders;
    SalesController(Orders orders) { this.orders = orders; }

    record Bucket(String name, long count, long amount) {}
    record Sales(long placed, long completed, long cancelled, long total, long freight,
                 long discounts, long received, long cancelledReceived, List<Bucket> days,
                 List<Bucket> payments, List<Bucket> modes, List<Bucket> products) {}

    @GetMapping
    @Transactional(readOnly = true)
    Sales report(@AuthenticationPrincipal Member user, @RequestParam LocalDate start, @RequestParam LocalDate end) {
        if (start.getYear() < 2000 || end.getYear() > 2100 || start.isAfter(end) || start.plusDays(92).isBefore(end)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Escolha um período de até 93 dias.");
        }
        var zone = BusinessRules.ZONE;
        var all = orders.findByRestaurantIdAndCreatedGreaterThanEqualAndCreatedLessThan(user.restaurantId(),
            start.atStartOfDay(zone).toInstant().toEpochMilli(), end.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli());
        var done = all.stream().filter(o -> o.stage == FoodOrder.Stage.COMPLETED).toList();
        var cancelled = all.stream().filter(o -> o.stage == FoodOrder.Stage.CANCELLED).toList();
        var top = done.stream().flatMap(o -> o.items.stream())
            .collect(Collectors.groupingBy(FoodOrder.Line::name))
            .entrySet().stream().map(e -> new Bucket(e.getKey(),
                e.getValue().stream().mapToLong(FoodOrder.Line::quantity).sum(),
                e.getValue().stream().mapToLong(l -> (long) l.unitPrice() * l.quantity()).sum()))
            .sorted(Comparator.comparingLong(Bucket::count).reversed().thenComparing(Bucket::name)).limit(10).toList();
        return new Sales(all.size(), done.size(), cancelled.size(), total(done),
            done.stream().mapToLong(o -> o.freight).sum(), done.stream().mapToLong(o -> o.discount).sum(),
            done.stream().filter(o -> o.received).mapToLong(o -> o.total).sum(),
            cancelled.stream().filter(o -> o.received).mapToLong(o -> o.total).sum(),
            group(done, o -> Instant.ofEpochMilli(o.created).atZone(zone).toLocalDate().toString()),
            group(done, o -> o.payment), group(done, o -> o.mode.name()), top);
    }

    private long total(List<FoodOrder> rows) { return rows.stream().mapToLong(o -> o.total).sum(); }

    private List<Bucket> group(List<FoodOrder> rows, Function<FoodOrder,String> key) {
        return rows.stream().collect(Collectors.groupingBy(key, TreeMap::new, Collectors.toList()))
            .entrySet().stream().map(e -> new Bucket(e.getKey(), e.getValue().size(), total(e.getValue()))).toList();
    }
}
