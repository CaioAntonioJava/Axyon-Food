package com.axyon.food.restaurants;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.time.format.DateTimeParseException;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public record BusinessRules(@NotNull @Valid Service service,
                            @NotNull @Size(max=25) List<@NotNull @Valid Coupon> coupons) {
    public static final ZoneId ZONE = ZoneId.of("America/Sao_Paulo");
    public static final BusinessRules DEFAULT = new BusinessRules(new Service(
        Collections.nCopies(7, new Hours(true, "00:00", "00:00")), true, List.of(),
        List.of(Payment.PIX, Payment.CARD, Payment.CASH)), List.of());

    public enum Payment { PIX, CARD, CASH }
    public enum Kind { PERCENT, FIXED }
    private static final String TIME = "([01][0-9]|2[0-3]):[0-5][0-9]";

    public record Hours(@NotNull Boolean enabled,
                        @NotNull @Pattern(regexp=TIME) String start,
                        @NotNull @Pattern(regexp=TIME) String end) {}

    public record District(@NotBlank @Size(max=80) String name,
                           @NotNull @Min(0) @Max(100000) Integer fee,
                           @NotNull @Min(0) @Max(10000000) Integer minimum) {}

    public record Service(@NotNull @Size(min=7,max=7) List<@Valid @NotNull Hours> week,
                          @NotNull Boolean delivery,
                          @NotNull @Size(max=35) List<@NotNull @Valid District> districts,
                          @NotEmpty @Size(max=3) List<@NotNull Payment> payments) {
        public boolean accepts(long time) {
            var local = Instant.ofEpochMilli(time).atZone(ZONE);
            int day = local.getDayOfWeek().getValue() - 1;
            var today = week.get(day);
            var previous = week.get((day + 6) % 7);
            var at = local.toLocalTime().toString().substring(0, 5);
            if (previous.enabled() && previous.start().compareTo(previous.end()) > 0 &&
                    at.compareTo(previous.end()) < 0) return true;
            if (!today.enabled()) return false;
            if (today.start().equals(today.end())) return true;
            return at.compareTo(today.start()) >= 0 && (today.start().compareTo(today.end()) > 0 ||
                at.compareTo(today.end()) < 0);
        }

        public District district(String name, int fallback) {
            if (!delivery) throw invalid("A loja está atendendo apenas retiradas.");
            if (districts.isEmpty() && (name == null || name.isBlank())) return new District("", fallback, 0);
            return districts.stream().filter(d -> d.name().equals(name)).findFirst()
                .orElseThrow(() -> invalid("Selecione um bairro atendido pela loja."));
        }
    }

    public record Coupon(@NotBlank @Pattern(regexp="[A-Z0-9_-]{3,32}") String code,
                         @NotNull Kind kind, @Min(1) @Max(10000000) int value,
                         @Min(0) @Max(10000000) int minimum, @Min(0) @Max(1000000) int maxUses,
                         @Size(max=10) String expires, @NotNull Boolean enabled) {
        private LocalDate expiry() {
            if (expires == null || expires.isEmpty()) return LocalDate.MAX;
            try { return LocalDate.parse(expires); }
            catch (DateTimeParseException e) { throw invalid("Data de validade inválida."); }
        }

        public int discount(int subtotal, long uses, LocalDate today) {
            if (!enabled || expiry().isBefore(today) || (maxUses > 0 && uses >= maxUses)) {
                throw invalid("Cupom vencido ou indisponível.");
            }
            if (subtotal < minimum) throw invalid("O subtotal não atingiu o mínimo do cupom.");
            int amount = kind == Kind.PERCENT ? (int) ((subtotal * (long) value + 50) / 100) : value;
            if (amount <= 0 || amount >= subtotal) throw invalid("O desconto precisa ser menor que o subtotal.");
            return amount;
        }
    }

    public void validate() {
        var names = new HashSet<String>();
        for (var district : service.districts()) {
            if (!district.name().equals(district.name().strip()) || !names.add(district.name().toLowerCase(Locale.ROOT))) {
                throw invalid("Revise os nomes dos bairros. Evite nomes repetidos.");
            }
        }
        if (new HashSet<>(service.payments()).size() != service.payments().size()) {
            throw invalid("Forma de pagamento duplicada.");
        }
        var codes = new HashSet<String>();
        for (var coupon : coupons) {
            if (!codes.add(coupon.code())) throw invalid("Código de cupom repetido.");
            if (coupon.kind() == Kind.PERCENT && coupon.value() > 99) throw invalid("Percentual máximo de 99%.");
            coupon.expiry();
        }
        if (Storage.encode(this).length() > 12000) throw invalid("Reduza a quantidade de regras cadastradas.");
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    @Converter
    public static class Storage implements AttributeConverter<BusinessRules, String> {
        private static final ObjectMapper JSON = new ObjectMapper();
        static String encode(BusinessRules rules) {
            try { return JSON.writeValueAsString(rules); }
            catch (JsonProcessingException e) { throw new IllegalStateException(e); }
        }

        public String convertToDatabaseColumn(BusinessRules rules) {
            return rules == null ? null : encode(rules);
        }

        public BusinessRules convertToEntityAttribute(String value) {
            if (value == null) return DEFAULT;
            try { return JSON.readValue(value, BusinessRules.class); }
            catch (JsonProcessingException e) { throw new IllegalStateException(e); }
        }
    }
}
