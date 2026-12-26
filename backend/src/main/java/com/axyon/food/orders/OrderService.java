package com.axyon.food.orders;

import com.axyon.food.catalog.*;
import com.axyon.food.restaurants.*;
import com.axyon.food.identity.Member;
import com.axyon.food.media.Photos;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static com.axyon.food.orders.FoodOrder.*;

@Service
@Transactional(readOnly = true)
public class OrderService {
    private final Orders orders;
    private final Products products;
    private final Restaurants restaurants;

    private final Photos photos;
    OrderService(Orders orders, Products products, Restaurants restaurants, Photos photos) {
        this.photos = photos;
        this.orders = orders;
        this.products = products;
        this.restaurants = restaurants;
    }

    public record Item(@Positive long productId, @Min(1) @Max(50) int quantity,
                       @Size(max=45) String size, @Size(max=12) List<@NotBlank @Size(max=45) String> extras) {
        public Item(long productId, int quantity) { this(productId, quantity, null, List.of()); }
        public Item {
            extras = extras == null ? List.of() : extras;
        }
    }
    public record Request(@NotBlank @Size(max=60) String customer, @NotNull Mode mode,
                          @Size(max=240) String address, @Size(max=240) String note,
                          long slot, @NotEmpty @Size(max=50) List<@NotNull @Valid Item> items,
                          @Positive Integer expectedTotal) {
        public Request(String customer, Mode mode, String address, String note, long slot, List<Item> items) {
            this(customer, mode, address, note, slot, items, null);
        }
    }
    public record Slot(long time, int left) {}
    public record Menu(String slug, String name, int deliveryFee, boolean paused,
                       List<Product> products, List<Slot> slots, String accent, String tagline, String logo) {}
    record Ticket(long id, String token, String customer, Mode mode, String address, String note,
                  long slot, long created, Stage stage, int total, List<Line> items) {
        Ticket(FoodOrder o) {
            this(o.id, o.token, o.customer, o.mode, o.address, o.note, o.slot, o.created,
                o.stage, o.total, List.copyOf(o.items));
        }
    }
    record Tracking(long id, Mode mode, long slot, Stage stage, int total, List<Line> items) {}
    record Dashboard(Menu menu, int capacity, List<Ticket> orders, Member user) {}
    record Settings(@Min(1) @Max(100) int capacity, @NotNull Boolean paused,
                    @Size(max=100) @Pattern(regexp=".*\\S.*") String name, @Min(0) @Max(100000) Integer deliveryFee,
                    @Pattern(regexp="#[0-9A-Fa-f]{6}") String accent, @Size(max=140) String tagline,
                    @Size(max=1000000) String logo) {
        Settings(int capacity, boolean paused) { this(capacity, paused, null, null, null, null, null); }
    }
    record Change(@NotNull Stage expected, boolean cancel) {}

    public Menu menu(String slug) {
        return menu(restaurants.findBySlug(slug).orElseThrow(OrderService::missing));
    }

    private Menu menu(Restaurant restaurant) {
        return new Menu(restaurant.slug(), restaurant.name(), restaurant.deliveryFee(), restaurant.paused(),
            products.sellable(restaurant.id()), slots(restaurant), restaurant.accent(), restaurant.tagline(), restaurant.logo());
    }

    private List<Slot> slots(Restaurant restaurant) {
        long interval = 15 * 60_000L;
        long first = ((System.currentTimeMillis() + interval - 1) / interval + 2) * interval;
        var booked = orders.occupancy(restaurant.id(), first, Stage.CANCELLED).stream()
            .collect(Collectors.toMap(Orders.Occupancy::getSlot, Orders.Occupancy::getUsed));
        return LongStream.range(0, 8).map(i -> first + i * interval)
            .mapToObj(t -> new Slot(t, restaurant.paused() ? 0 :
                Math.max(0, restaurant.capacity() - booked.getOrDefault(t, 0)))).toList();
    }

    Dashboard dashboard(Member user) {
        var tenant = user.restaurantId();
        var restaurant = restaurants.findById(tenant).orElseThrow(OrderService::missing);
        if (user.kitchen()) {
            var menu = new Menu(restaurant.slug(), restaurant.name(), 0, restaurant.paused(), List.of(), List.of(),
                restaurant.accent(), restaurant.tagline(), restaurant.logo());
            var queue = orders.findByRestaurantIdAndStageInOrderByIdDesc(tenant, List.of(Stage.PREPARING, Stage.READY))
                .stream().map(o -> new Ticket(o.id, "", "", o.mode, "", o.note, o.slot, o.created, o.stage, 0,
                    o.items.stream().map(i -> new Line(i.productId(), i.name(), 0, i.quantity(), i.lineNo(), i.details())).toList())).toList();
            return new Dashboard(menu, 0, queue, user);
        }
        var tickets = orders.findByRestaurantIdOrderByIdDesc(tenant).stream().map(Ticket::new).toList();
        return new Dashboard(menu(restaurant), restaurant.capacity(), tickets, user);
    }

    @Transactional
    void configure(long tenant, Settings settings) {
        var restaurant = restaurants.findLockedById(tenant).orElseThrow(OrderService::missing);
        restaurant.configure(settings.capacity(), settings.paused());
        restaurant.updateProfile(settings.name(), settings.deliveryFee());
        restaurant.brand(settings.accent(), settings.tagline(), photos.replace(tenant, restaurant.logo(), settings.logo()));
    }

    @Transactional
    public String place(String slug, Request request) {
        // Serialize reservations and configuration changes only for this restaurant.
        var restaurant = restaurants.findLockedBySlug(slug).orElseThrow(OrderService::missing);
        if (slots(restaurant).stream().noneMatch(s -> s.time() == request.slot() && s.left() > 0)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Horário indisponível. Escolha outro.");
        }
        var order = new FoodOrder();
        order.restaurantId = restaurant.id();
        order.customer = request.customer().strip();
        order.created = System.currentTimeMillis();
        order.mode = request.mode();
        order.slot = request.slot();
        order.note = Objects.toString(request.note(), "").strip();
        order.address = "";
        if (order.mode == Mode.DELIVERY) {
            order.address = Objects.toString(request.address(), "").strip();
            if (order.address.length() < 5) throw invalid("Informe o endereço completo.");
            order.total = restaurant.deliveryFee();
        }

        var catalog = products.sellable(restaurant.id()).stream()
            .collect(Collectors.toMap(Product::getId, p -> p));
        var quantities = new HashMap<Long,Integer>();
        for (var item : request.items()) {
            var product = catalog.get(item.productId());
            if (product == null) throw invalid("Item indisponível. Revise seu pedido.");
            if (quantities.merge(item.productId(), item.quantity(), Integer::sum) > 50) {
                throw invalid("O limite é de 50 unidades por produto.");
            }
            var selection = product.getOptions().select(product.getPrice(), item.size(), item.extras(), catalog);
            order.items.add(new Line(product.getId(), product.getName(), selection.unitPrice(), item.quantity(),
                order.items.size(), selection.details()));
            order.total = Math.addExact(order.total, Math.multiplyExact(selection.unitPrice(), item.quantity()));
        }
        if (request.expectedTotal() != null && request.expectedTotal() != order.total) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O preço mudou. Revise o total antes de confirmar.");
        }
        return orders.save(order).token;
    }

    Tracking track(String token) {
        var o = orders.findByToken(token).orElseThrow(OrderService::missing);
        return new Tracking(o.id, o.mode, o.slot, o.stage, o.total, List.copyOf(o.items));
    }

    @Transactional
    void change(long tenant, long id, Change change) {
        orders.findByRestaurantIdAndId(tenant, id).orElseThrow(OrderService::missing)
            .advance(change.expected(), change.cancel());
    }

    private static ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro não encontrado.");
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
