package com.axyon.food.orders;

import com.axyon.food.catalog.*;
import com.axyon.food.identity.Accounts;
import com.axyon.food.restaurants.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import static com.axyon.food.orders.FoodOrder.*;
import static com.axyon.food.orders.OrderService.*;

@Component
@ConditionalOnProperty(name = "food.demo", havingValue = "true")
class DemoData implements ApplicationRunner {
    private final Restaurants restaurants;
    private final Products products;
    private final Accounts accounts;
    private final OrderService service;
    private final Orders orders;
    private final String password;

    DemoData(Restaurants restaurants, Products products, Accounts accounts, OrderService service,
             Orders orders, @Value("${food.demo-password}") String password) {
        this.restaurants = restaurants;
        this.products = products;
        this.accounts = accounts;
        this.service = service;
        this.orders = orders;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (restaurants.count() > 0) return;
        if (password.length() < 12) throw new IllegalStateException("Set a longer DEMO_PASSWORD");
        var house = restaurants.save(new Restaurant("sabor-da-casa", "Sabor da Casa", 600));
        var cafe = restaurants.save(new Restaurant("cafe-central", "Café Central", 400));
        accounts.register(house.id(), "loja@axyon.test", password);
        accounts.register(cafe.id(), "cafe@axyon.test", password);
        products.save(new Product(cafe.id(), "Café coado", "Café da casa, 180 ml", 750, "Bebidas"));
        products.save(new Product(cafe.id(), "Pão de queijo", "Porção com três unidades", 950, "Lanches"));
        products.save(new Product(house.id(), "Frango grelhado", "Arroz, feijão, legumes e filé de frango", 2690, "Pratos"));
        products.save(new Product(house.id(), "Bife à parmegiana", "Arroz, batata frita e molho de tomate", 3490, "Pratos"));
        products.save(new Product(house.id(), "Feijoada completa", "Arroz, couve, farofa e laranja", 3290, "Pratos"));
        products.save(new Product(house.id(), "Strogonoff de frango", "Arroz e batata palha", 2890, "Pratos"));
        products.save(new Product(house.id(), "Bowl vegetariano", "Grão-de-bico, legumes e folhas", 2490, "Pratos"));
        products.save(new Product(house.id(), "Suco de laranja", "Copo de 300 ml", 900, "Bebidas"));
        products.save(new Product(house.id(), "Coca-Cola", "Lata de 350 ml", 700, "Bebidas"));
        products.save(new Product(house.id(), "Pudim de leite", "Fatia individual", 850, "Sobremesas"));

        var menu = service.menu(house.slug());
        var names = List.of("Lucas Costa", "Fernanda Alves", "Rafael Souza", "Camila Lima",
            "João Pedro", "Mariana Silva", "Bruno Santos", "Ana Beatriz");
        for (int i = 0; i < names.size(); i++) {
            var items = List.of(new Item(menu.products().get(i % 5).getId(), i % 3 == 0 ? 2 : 1),
                new Item(menu.products().get(5 + i % 3).getId(), 1));
            var request = new Request(names.get(i), i % 2 == 0 ? Mode.PICKUP : Mode.DELIVERY,
                "Rua das Flores, 120", i == 7 ? "Sem cebola, por favor." : "",
                menu.slots().get(1 + i / 3).time(), items);
            var order = orders.findByToken(service.place(house.slug(), request)).orElseThrow();
            order.created -= (23 - 3L * i) * 60_000;
            order.stage = i < 2 ? Stage.READY : i < 5 ? Stage.PREPARING : Stage.NEW;
        }
    }
}
