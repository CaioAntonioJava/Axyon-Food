package com.axyon.food.catalog;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public record Customization(
        @NotNull @Size(max=8) List<@NotNull @Valid Option> sizes,
        @NotNull @Size(max=12) List<@NotNull @Valid Option> extras,
        @Min(0) @Max(12) int limit,
        @NotNull @Size(max=10) List<@NotNull @Valid Part> combo) {
    public record Option(@NotBlank @Size(max=45) String name, @Min(0) @Max(800000) int extra) {}
    public record Part(@Positive long productId, @Min(1) @Max(20) int quantity) {}
    public record Selection(int unitPrice, String details) {}
    public static final Customization EMPTY = new Customization(List.of(), List.of(), 0, List.of());

    public boolean contains(long id) {
        return combo.stream().anyMatch(p -> p.productId() == id);
    }

    void validate(Product product, List<Product> catalog) {
        for (var group : List.of(sizes, extras)) {
            var names = new HashSet<String>();
            for (var option : group) {
                if (!option.name().equals(option.name().strip()) ||
                        !names.add(option.name().toLowerCase(Locale.ROOT))) {
                    throw invalid("Revise os nomes das opções. Evite espaços nas pontas e nomes repetidos.");
                }
            }
        }
        if (limit > extras.size() || (limit == 0 && !extras.isEmpty())) {
            throw invalid("Confira o limite de adicionais.");
        }
        if (!sizes.isEmpty() && sizes.stream().noneMatch(o -> o.extra() == 0)) {
            throw invalid("Um tamanho deve ter acréscimo zero para usar o preço base.");
        }
        int highest = product.getPrice() + sizes.stream().mapToInt(Option::extra).max().orElse(0)
            + extras.stream().map(Option::extra).sorted(Comparator.reverseOrder()).limit(limit).mapToInt(i -> i).sum();
        if (highest > 800000) throw invalid("O valor unitário com opções não pode passar de R$ 8.000.");
        if (combo.isEmpty()) return;
        if (combo.stream().mapToInt(Part::quantity).sum() < 2) throw invalid("Inclua ao menos dois itens no combo.");
        if (product.getId() != null && catalog.stream().anyMatch(p -> p.getOptions().contains(product.getId()))) {
            throw invalid("Este produto já integra outro combo.");
        }
        var ids = new HashSet<Long>();
        for (var part : combo) {
            if (!ids.add(part.productId()) || Objects.equals(part.productId(), product.getId()) ||
                catalog.stream().noneMatch(p -> p.getId() == part.productId() && p.getOptions().combo.isEmpty())) {
                throw invalid("O combo deve conter produtos individuais da mesma loja, sem repetições.");
            }
        }
    }

    public Selection select(int base, String size, List<String> requested, Map<Long, Product> catalog) {
        var details = new StringJoiner(" · ");
        int price = base;
        if (!sizes.isEmpty() || size != null) {
            var match = sizes.stream().filter(o -> o.name().equals(size)).findFirst()
                .orElseThrow(() -> invalid("Escolha um tamanho disponível."));
            price += match.extra();
            details.add(match.name());
        }
        var selected = new HashSet<>(requested);
        if (selected.size() != requested.size() || selected.size() > limit) throw invalid("Confira os adicionais.");
        for (var option : extras) {
            if (selected.remove(option.name())) {
                details.add("+ " + option.name());
                price += option.extra();
            }
        }
        if (!selected.isEmpty()) throw invalid("Adicional indisponível.");
        for (var part : combo) {
            var product = catalog.get(part.productId());
            if (product == null) throw invalid("Combo indisponível.");
            details.add(part.quantity() + "× " + product.getName());
        }
        return new Selection(price, details.toString());
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    @Converter
    public static class Storage implements AttributeConverter<Customization,String> {
        private static final ObjectMapper JSON = new ObjectMapper();

        public String convertToDatabaseColumn(Customization value) {
            if (value == null || value.equals(EMPTY)) return null;
            try { return JSON.writeValueAsString(value); }
            catch (JsonProcessingException e) { throw new IllegalStateException(e); }
        }

        public Customization convertToEntityAttribute(String json) {
            if (json == null) return EMPTY;
            try { return JSON.readValue(json, Customization.class); }
            catch (JsonProcessingException e) { throw new IllegalStateException(e); }
        }
    }
}
