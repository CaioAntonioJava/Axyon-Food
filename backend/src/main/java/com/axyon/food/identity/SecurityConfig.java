package com.axyon.food.identity;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.InvalidBearerTokenException;
import java.util.List;
import org.springframework.web.util.WebUtils;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;

@Configuration
class SecurityConfig {
    static final String COOKIE = "axyon_session";

    @Bean
    BCryptPasswordEncoder passwords() { return new BCryptPasswordEncoder(); }

    @Bean
    SecretKey key(@Value("${food.secret}") String secret) {
        if (secret.length() < 32) throw new IllegalStateException("JWT_SECRET must be at least 32 characters");
        return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    @Bean
    JwtEncoder encoder(SecretKey key) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    @Bean
    SecurityFilterChain api(HttpSecurity http, SecretKey key, Operators operators) throws Exception {
        // Writes require a non-simple header. No cross-origin requests are allowed.
        return http.csrf(csrf -> csrf.disable())
            .sessionManagement(sm -> sm.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .logout(logout -> logout.disable())
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(req -> !"GET".equals(req.getMethod())
                    && !"1".equals(req.getHeader("X-Axyon"))).denyAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/public/**", "/swagger-ui/**",
                    "/swagger-ui.html", "/v3/api-docs/**").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/session", "/api/v1/registrations",
                    "/api/v1/public/*/orders", "/api/v1/public/*/discount").permitAll()
                .requestMatchers(HttpMethod.DELETE, "/api/v1/session").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/admin/dashboard").authenticated()
                .requestMatchers(HttpMethod.PATCH, "/api/v1/admin/orders/*").authenticated()
                .requestMatchers(HttpMethod.PUT, "/api/v1/admin/orders/*/receipt").hasAnyRole("OWNER","COUNTER")
                .requestMatchers("/api/v1/admin/**").hasRole("OWNER")
                .anyRequest().denyAll())
            .oauth2ResourceServer(oauth -> oauth
                .bearerTokenResolver(req -> {
                    var cookie = WebUtils.getCookie(req, COOKIE);
                    return cookie != null && req.getRequestURI().startsWith("/api/v1/admin/")
                        ? cookie.getValue() : null;
                })
                .jwt(j -> j.decoder(NimbusJwtDecoder.withSecretKey(key).build())
                    .jwtAuthenticationConverter(jwt -> {
                        Number restaurant = jwt.getClaim("restaurant");
                        Number version = jwt.getClaim("version");
                        var account = operators.findByIdAndRestaurantId(Long.parseLong(jwt.getSubject()),
                                restaurant.longValue())
                            .filter(a -> a.enabled && version != null && a.sessionVersion == version.longValue())
                            .orElseThrow(() -> new InvalidBearerTokenException("Session expired"));
                        var member = new Member(account.restaurantId, account.displayName, account.accessRole);
                        return UsernamePasswordAuthenticationToken.authenticated(member, null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + member.role())));
                    })))
            .build();
    }
}
