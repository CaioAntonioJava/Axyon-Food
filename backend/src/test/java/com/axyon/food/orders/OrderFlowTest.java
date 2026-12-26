package com.axyon.food.orders;

import com.axyon.food.catalog.*;
import com.axyon.food.identity.Accounts;
import com.axyon.food.restaurants.*;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;
import java.util.*;
import java.util.concurrent.*;

import static com.axyon.food.orders.FoodOrder.*;
import static com.axyon.food.orders.OrderService.*;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:food;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "food.secret=only-for-tests-with-an-in-memory-database",
    "food.demo=false", "food.secure-cookie=false"
})
@AutoConfigureMockMvc
class OrderFlowTest {
    @Autowired Restaurants restaurants;
    @Autowired Products products;
    @Autowired OrderService service;
    @Autowired Accounts accounts;
    @Autowired MockMvc mvc;
    Restaurant restaurant;
    long slot;
    long product;

    @BeforeEach
    void createRestaurant() {
        restaurant = restaurants.save(new Restaurant(UUID.randomUUID().toString(), "Teste", 600));
        product = products.save(new Product(restaurant.id(), "Prato", "Teste", 2690)).getId();
        slot = service.menu(restaurant.slug()).slots().get(2).time();
    }

    private String place(Mode mode) {
        return service.place(restaurant.slug(), new Request("Teste", mode, "Rua A, 20", null,
            slot, List.of(new Item(product, 2))));
    }

    @Test
    void serializesLastSlotAndRestoresCapacityOnCancellation() throws Exception {
        service.configure(restaurant.id(), new Settings(1, false));
        var barrier = new CyclicBarrier(2);
        Callable<Integer> book = () -> {
            barrier.await(5, TimeUnit.SECONDS);
            try {
                place(Mode.PICKUP);
                return 201;
            } catch (ResponseStatusException ex) {
                return ex.getStatusCode().value();
            }
        };
        try (var pool = Executors.newFixedThreadPool(2)) {
            var requests = pool.invokeAll(List.of(book, book), 15, TimeUnit.SECONDS);
            assertThat(List.of(requests.get(0).get(), requests.get(1).get())).containsExactlyInAnyOrder(201, 409);
        }
        var ticket = service.dashboard(new com.axyon.food.identity.Member(restaurant.id(), "Teste", "OWNER"))
            .orders().getFirst();
        assertThat(ticket.total()).isEqualTo(5380);
        service.change(restaurant.id(), ticket.id(), new Change(Stage.NEW, true));
        assertThat(place(Mode.PICKUP)).isNotBlank();
        service.configure(restaurant.id(), new Settings(12, true));
        assertThatThrownBy(() -> place(Mode.PICKUP)).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void tracksDeliveryAndRejectsStaleOrTerminalTransitions() {
        var token = place(Mode.DELIVERY);
        var ticket = service.track(token);
        assertThat(ticket.total()).isEqualTo(5980);
        for (Stage stage : List.of(Stage.NEW, Stage.PREPARING, Stage.READY, Stage.OUT_FOR_DELIVERY)) {
            assertThat(service.track(token).stage()).isEqualTo(stage);
            service.change(restaurant.id(), ticket.id(), new Change(stage, false));
            assertThatThrownBy(() -> service.change(restaurant.id(), ticket.id(), new Change(stage, false)))
                .isInstanceOf(ResponseStatusException.class);
        }
        assertThat(service.track(token).stage()).isEqualTo(Stage.COMPLETED);
        assertThatThrownBy(() -> service.change(restaurant.id(), ticket.id(), new Change(Stage.COMPLETED, true)))
            .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void isolatesOperatorAndProductAccess() throws Exception {
        var other = restaurants.save(new Restaurant("other", "Outra", 0));
        accounts.register(other.id(), "other@example.test", "local-only-password");
        var ticket = service.track(place(Mode.PICKUP));
        var path = "/api/v1/admin/dashboard";
        mvc.perform(get(path)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/session")).andExpect(status().is4xxClientError());
        var response = mvc.perform(post("/api/v1/session").header("X-Axyon", "1")
            .contentType(MediaType.APPLICATION_JSON)
            .content("""
                {"email":"other@example.test","password":"local-only-password"}
                """)).andExpect(status().isNoContent()).andReturn().getResponse();
        Cookie cookie = response.getCookie("axyon_session");
        assertThat(cookie).isNotNull();
        mvc.perform(get(path).cookie(cookie)).andExpect(status().isOk())
            .andExpect(jsonPath("$.menu.slug").value("other"))
            .andExpect(jsonPath("$.orders").isEmpty());
        mvc.perform(patch("/api/v1/admin/orders/" + ticket.id()).cookie(cookie)
            .header("X-Axyon", "1").contentType(MediaType.APPLICATION_JSON)
            .content("{\"expected\":\"NEW\"}")).andExpect(status().isNotFound());
        assertThatThrownBy(() -> service.place("other", new Request("Teste", Mode.PICKUP, "", "",
            slot, List.of(new Item(product, 1))))).isInstanceOf(ResponseStatusException.class);
    }
}
