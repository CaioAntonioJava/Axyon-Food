package com.axyon.food.orders;

import jakarta.persistence.*;
import java.util.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@Entity
class FoodOrder {
    enum Mode { PICKUP, DELIVERY }
    enum Stage { NEW, PREPARING, READY, OUT_FOR_DELIVERY, COMPLETED, CANCELLED }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    long restaurantId;
    String token = UUID.randomUUID().toString();
    String customer;
    @Enumerated(EnumType.STRING) @JdbcTypeCode(SqlTypes.VARCHAR)
    Mode mode;
    String address;
    String note;
    long slot;
    long created;
    @Enumerated(EnumType.STRING) @JdbcTypeCode(SqlTypes.VARCHAR)
    Stage stage = Stage.NEW;
    int total;
    String neighborhood = "";
    int freight;
    int discount;
    String coupon = "";
    String payment = "UNKNOWN";
    Integer tendered;
    boolean received;

    @ElementCollection
    @CollectionTable(name = "order_line", joinColumns = @JoinColumn(name = "order_id"))
    @OrderBy("lineNo, productId")
    List<Line> items = new ArrayList<>();

    @Embeddable
    public record Line(long productId, String name, int unitPrice, int quantity, int lineNo, String details) {}

    void advance(Stage expected, boolean cancel) {
        if (stage != expected || stage == Stage.COMPLETED || stage == Stage.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O pedido mudou. Confira a fila.");
        }
        stage = cancel ? Stage.CANCELLED : switch (stage) {
            case NEW -> Stage.PREPARING;
            case PREPARING -> Stage.READY;
            case READY -> mode == Mode.PICKUP ? Stage.COMPLETED : Stage.OUT_FOR_DELIVERY;
            case OUT_FOR_DELIVERY -> Stage.COMPLETED;
            default -> throw new IllegalStateException();
        };
    }
}
