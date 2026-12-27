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
    void protectsRulesAndValidatesFreightCouponsCashAndSales() throws Exception {
        var owner = register("payments");
        var other = register("other-payments");
        var rulesPath = API+"admin/rules";
        var policy = (com.fasterxml.jackson.databind.node.ObjectNode) json(send(get(rulesPath),owner,null));
        var service = (com.fasterxml.jackson.databind.node.ObjectNode) policy.path("service");
        service.putArray("payments").add("CASH");
        service.putArray("districts").addObject().put("name","Centro").put("fee",700).put("minimum",1000);
        policy.putArray("coupons").addObject().put("code","FOOD10").put("enabled",true)
            .put("maxUses",1).put("value",10).put("kind","PERCENT").put("minimum",1000);
        send(put(rulesPath),owner,policy.toString()).andExpect(status().isNoContent());
        var menu = json(send(get(API+"public/payments/menu"),null,null));
        assertThat(menu.toString()).doesNotContain("FOOD10");
        var slot = menu.at("/slots/3/time").asLong();
        var product = json(send(post(PRODUCTS),owner,PRODUCT.formatted(2000,true))).get("id").asLong();
        var order = """
            {"customer":"Bia","mode":"DELIVERY","neighborhood":"Centro","address":"Rua A, 1",
             "payment":"CASH","tendered":3000,"coupon":"food10","slot":%d,"expectedTotal":2500,
             "items":[{"productId":%d,"quantity":1}]}
            """.formatted(slot,product);
        String submit = API+"public/payments/orders";
        send(post(submit),null,order.replace("Centro","Bairro")).andExpect(status().isBadRequest());
        send(post(submit),null,order.replace("3000","2400")).andExpect(status().isBadRequest());
        send(post(submit),null,order.replace("CASH","PIX")).andExpect(status().isBadRequest());
        send(post(API+"public/payments/discount"),null,order).andExpect(jsonPath("$.discount").value(200));
        var token = json(send(post(submit),null,order).andExpect(status().isCreated())).get("token").asText();
        send(post(submit),null,order).andExpect(status().isBadRequest());
        var ticket = json(send(get(API+"public/track/"+token),null,null));
        assertThat(ticket.at("/bill/change").asInt()).isEqualTo(500);
        String path = API+"admin/orders/"+ticket.get("id").asLong();
        send(put(path+"/receipt"),other,"").andExpect(status().isNotFound());
        send(put(path+"/receipt"),owner,"").andExpect(status().isNoContent());
        var today = java.time.LocalDate.now(com.axyon.food.restaurants.BusinessRules.ZONE);
        var report = API+"admin/sales?start="+today+"&end="+today;
        send(get(report),owner,null).andExpect(jsonPath("$.total").value(0));
        for (var stage : java.util.List.of("NEW","PREPARING","READY","OUT_FOR_DELIVERY")) {
            send(patch(path),owner,"{\"expected\":\""+stage+"\"}").andExpect(status().isNoContent());
        }
        send(get(report),owner,null).andExpect(jsonPath("$.total").value(2500))
            .andExpect(jsonPath("$.received").value(2500)).andExpect(jsonPath("$.discounts").value(200))
            .andExpect(jsonPath("$.freight").value(700)).andExpect(jsonPath("$.products[0].amount").value(2000));
        send(get(report),other,null).andExpect(jsonPath("$.placed").value(0));
        for (var day:service.get("week")) ((com.fasterxml.jackson.databind.node.ObjectNode)day).put("enabled",false);
        send(put(rulesPath),owner,policy.toString()).andExpect(status().isNoContent());
        send(get(API+"public/payments/menu"),null,null).andExpect(jsonPath("$.slots").isEmpty());
        send(post(submit),null,order).andExpect(status().isConflict());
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
        send(get(API+"admin/rules"),staff,null).andExpect(status().isForbidden());
        send(get(API+"admin/sales"),staff,null).andExpect(status().isForbidden());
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
    void pricesVariantsTracksSnapshotsAndChecksComboOwnership() throws Exception {
        var owner = register("variants");
        var other = register("combo-other");
        String options = """
            {"name":"Pizza","category":"Massas","description":"","price":2000,"available":true,
            "options":{"sizes":[{"name":"M","extra":0},{"name":"G","extra":500}],
              "extras":[{"name":"Bacon","extra":250},{"name":"Queijo","extra":300}],
              "limit":1,"combo":[]}}
            """;
        var id = json(send(post(PRODUCTS),owner,options).andExpect(status().isCreated())).get("id").asLong();
        var menu = API+"public/variants/menu";
        var slot = json(send(get(menu),null,null)).at("/slots/2/time").asLong();
        var order = """
            {"mode":"PICKUP","customer":"Teste","slot":%d,"items":[
            {"productId":%d,"quantity":1,"size":"M"},
            {"productId":%d,"quantity":2,"size":"G","extras":["Bacon"]}],"expectedTotal":7500}
            """.formatted(slot,id,id);
        var path = API+"public/variants/orders";
        send(post(path),null,order.replace("7500","1")).andExpect(status().isConflict());
        send(post(path),null,order.replace("\"M\"","\"X\"")).andExpect(status().isBadRequest());
        send(post(path),null,order.replace("\"Bacon\"","\"Queijo\",\"Bacon\"")).andExpect(status().isBadRequest());
        var token = json(send(post(path),null,order).andExpect(status().isCreated())).get("token").asText();
        var combo = """
            {"name":"Dupla","category":"Combos","description":"","price":3500,"available":true,
            "options":{"sizes":[],"extras":[],"limit":0,"combo":[{"productId":%d,"quantity":2}]}}
            """.formatted(id);
        send(post(PRODUCTS),other,combo).andExpect(status().isBadRequest());
        var bundle = json(send(post(PRODUCTS),owner,combo).andExpect(status().isCreated())).get("id").asLong();
        send(get(menu),null,null).andExpect(jsonPath("$.products.length()").value(2));
        send(delete(PRODUCTS+"/"+id),owner,"").andExpect(status().isConflict());
        send(put(PRODUCTS+"/"+id),owner,PRODUCT.formatted(100,false)).andExpect(status().isOk());
        send(get(menu),null,null).andExpect(jsonPath("$.products").isEmpty());
        send(post(path),null,order.replace("\"productId\":"+id,"\"productId\":"+bundle)).andExpect(status().isBadRequest());
        send(get(API+"public/track/"+token),null,null)
            .andExpect(jsonPath("$.items.length()").value(2))
            .andExpect(jsonPath("$.items[1].unitPrice").value(2750))
            .andExpect(jsonPath("$.items[1].details").value("G · + Bacon"));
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
