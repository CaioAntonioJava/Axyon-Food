package com.axyon.food.management;

import com.fasterxml.jackson.databind.*;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.*;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:management;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "food.secret=only-for-tests-with-an-in-memory-database", "food.demo=false", "food.secure-cookie=false"
})
@AutoConfigureMockMvc
class ManagementTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    static final String API = "/api/v1/";
    static final String TEAM = API + "admin/team";
    static final String PRODUCTS = API + "admin/products";
    static final String BOARD = API + "admin/dashboard";
    static final String SIGNUP = """
        {"name":"Ana","restaurant":"Casa","slug":"%s","email":"%s@test.local",
         "password":"only-for-testing","deliveryFee":500}
        """;
    static final String PRODUCT = """
        {"name":"Sopa","category":"Entradas","description":"Quente","price":%d,"available":%s}
        """;
    static final String STAFF = """
        {"name":"Bia","email":"%s@test.local","role":"%s","password":"only-for-testing","enabled":%s}
        """;

    ResultActions send(MockHttpServletRequestBuilder req, Cookie cookie, String json) throws Exception {
        if (cookie != null) req.cookie(cookie);
        if (json != null) req.contentType(MediaType.APPLICATION_JSON).content(json).header("X-Axyon", "1");
        return mvc.perform(req);
    }

    JsonNode json(ResultActions result) throws Exception {
        return mapper.readTree(result.andReturn().getResponse().getContentAsByteArray());
    }

    Cookie register(String slug) throws Exception {
        return send(post(API+"registrations"), null, SIGNUP.formatted(slug,slug))
            .andExpect(status().isCreated()).andReturn().getResponse().getCookie("axyon_session");
    }

    Cookie login(String email) throws Exception {
        return send(post(API+"session"), null, """
            {"email":"%s@test.local","password":"only-for-testing"}
            """.formatted(email)).andExpect(status().isNoContent()).andReturn().getResponse().getCookie("axyon_session");
    }

    @Test
    void avoidsSlugConflictsAndRollsBackDuplicateOwner() throws Exception {
        register("unique-store");
        send(post(API+"registrations"), null, SIGNUP.formatted("unique-store","another")).andExpect(status().isConflict());
        send(post(API+"registrations"), null, SIGNUP.formatted("acompanhar","another")).andExpect(status().isConflict());
        send(post(API+"registrations"), null, SIGNUP.formatted("unused","unique-store")).andExpect(status().isConflict());
        send(get(API+"public/unused/menu"), null, null).andExpect(status().isNotFound());
    }

    @Test
    void restrictsCrossTenantWritesAndRevokesStaffSessions() throws Exception {
        var owner = register("north");
        var other = register("south");
        var body = STAFF.formatted("counter","COUNTER",true);
        var entry = json(send(post(TEAM), owner, body).andExpect(status().isCreated()));
        var path = TEAM+"/"+entry.get("id").asLong();
        var staff = login("counter");
        send(get(BOARD), staff, null).andExpect(status().isOk());
        send(get(TEAM), staff, null).andExpect(status().isForbidden());
        send(post(PRODUCTS), staff, PRODUCT.formatted(100,true)).andExpect(status().isForbidden());
        send(put(API+"admin/settings"), staff, "{}").andExpect(status().isForbidden());
        send(put(path), other, body).andExpect(status().isNotFound());
        send(put(path), owner, STAFF.formatted("counter","OWNER",true)).andExpect(status().isBadRequest());
        send(put(path), owner, STAFF.formatted("counter","COUNTER",false)).andExpect(status().isOk());
        send(get(BOARD), staff, null).andExpect(status().isUnauthorized());
        send(put(path), owner, body).andExpect(status().isOk());
        send(get(BOARD), staff, null).andExpect(status().isUnauthorized());
        assertThat(login("counter")).isNotNull();
    }

    @Test
    void preservesSoldItemsAndLimitsKitchenToPreparation() throws Exception {
        var owner = register("kitchen");
        var other = register("other-kitchen");
        send(post(TEAM), owner, STAFF.formatted("cook","KITCHEN",true)).andExpect(status().isCreated());
        var cook = login("cook");
        long product = json(send(post(PRODUCTS), owner, PRODUCT.formatted(900,true))).get("id").asLong();
        String path = PRODUCTS+"/"+product;
        send(put(path), other, PRODUCT.formatted(800,true)).andExpect(status().isNotFound());
        send(delete(path), other, "").andExpect(status().isNotFound());
        var menu = API+"public/kitchen/menu";
        long slot = json(send(get(menu), null, null)).at("/slots/2/time").asLong();
        var order = """
            {"mode":"DELIVERY","customer":"Teste","address":"Rua A, 45","slot":%d,
             "items":[{"productId":%d,"quantity":1}],"expectedTotal":1400}
            """.formatted(slot,product);
        var submit = API+"public/kitchen/orders";
        var token = json(send(post(submit), null, order).andExpect(status().isCreated())).get("token").asText();
        send(put(path), owner, PRODUCT.formatted(950,true)).andExpect(status().isOk());
        send(post(submit), null, order).andExpect(status().isConflict());
        send(put(path), owner, PRODUCT.formatted(950,false)).andExpect(status().isOk());
        send(get(menu), null, null).andExpect(jsonPath("$.products").isEmpty());
        send(post(submit), null, order).andExpect(status().isBadRequest());
        send(delete(path), owner, "").andExpect(status().isNoContent());
        var tracked = json(send(get(API+"public/track/"+token), null, null));
        assertThat(tracked.at("/items/0/unitPrice").asInt()).isEqualTo(900);
        String change = API+"admin/orders/"+tracked.get("id").asLong();
        send(get(BOARD), cook, null).andExpect(jsonPath("$.orders").isEmpty());
        send(patch(change), cook, "{\"expected\":\"NEW\"}").andExpect(status().isForbidden());
        send(patch(change), owner, "{\"expected\":\"NEW\"}").andExpect(status().isNoContent());
        send(get(BOARD), cook, null).andExpect(jsonPath("$.orders[0].address").isEmpty())
            .andExpect(jsonPath("$.orders[0].token").isEmpty()).andExpect(jsonPath("$.orders[0].total").value(0));
        send(patch(change), cook, "{\"expected\":\"PREPARING\",\"cancel\":true}").andExpect(status().isForbidden());
        send(patch(change), cook, "{\"expected\":\"PREPARING\"}").andExpect(status().isNoContent());
        send(patch(change), cook, "{\"expected\":\"READY\"}").andExpect(status().isForbidden());
    }
}
