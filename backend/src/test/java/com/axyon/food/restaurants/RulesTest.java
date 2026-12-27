package com.axyon.food.restaurants;

import org.junit.jupiter.api.Test;
import java.time.*;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static com.axyon.food.restaurants.BusinessRules.*;

class RulesTest {
    @Test
    void handlesNightShiftsAndDayBoundaries() {
        var week = new ArrayList<>(Collections.nCopies(7, new Hours(false, "00:00", "00:00")));
        week.set(6, new Hours(true, "18:00", "02:00"));
        var service = new Service(week, false, List.of(), List.of(Payment.CARD));
        var start = LocalDate.of(2026,12,27).atTime(18,0).atZone(ZONE);
        assertThat(service.accepts(start.minusMinutes(1).toInstant().toEpochMilli())).isFalse();
        assertThat(service.accepts(start.toInstant().toEpochMilli())).isTrue();
        assertThat(service.accepts(start.plusHours(7).toInstant().toEpochMilli())).isTrue();
        assertThat(service.accepts(start.plusHours(8).toInstant().toEpochMilli())).isFalse();
        assertThatThrownBy(() -> service.district("", 0)).hasMessageContaining("retiradas");
    }

    @Test
    void checksMinimumExpiryAndUsage() {
        var coupon = new Coupon("FIXO", Kind.FIXED, 100, 500, 2, "2026-12-31", true);
        var day = LocalDate.of(2026,12,31);
        assertThat(coupon.discount(500,1,day)).isEqualTo(100);
        assertThatThrownBy(() -> coupon.discount(499,0,day)).hasMessageContaining("mínimo");
        assertThatThrownBy(() -> coupon.discount(500,0,day.plusDays(1))).hasMessageContaining("vencido");
        assertThatThrownBy(() -> coupon.discount(500,2,day)).hasMessageContaining("indisponível");
    }
}
