package com.axyon.food.identity;

import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1")
class SessionController {
    private final Operators operators;
    private final BCryptPasswordEncoder passwords;
    private final JwtEncoder encoder;
    private final boolean secure;
    private final String dummyHash;
    private final Accounts accounts;

    SessionController(Operators operators, BCryptPasswordEncoder passwords, JwtEncoder encoder, Accounts accounts,
                      @Value("${food.secure-cookie}") boolean secure) {
        this.operators = operators;
        this.accounts = accounts;
        this.passwords = passwords;
        this.encoder = encoder;
        this.secure = secure;
        this.dummyHash = passwords.encode("placeholder");
    }

    record Login(@NotBlank @Email @Size(max=180) String email, @NotBlank @Size(max=72) String password) {}

    @PostMapping("/registrations")
    @ResponseStatus(HttpStatus.CREATED)
    java.util.Map<String,String> signup(@Valid @RequestBody Accounts.Registration registration, HttpServletResponse response) {
        start(accounts.createRestaurant(registration), response);
        return java.util.Map.of("slug", registration.slug());
    }

    @PostMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void login(@Valid @RequestBody Login login, HttpServletResponse response) {
        var user = operators.findByEmail(login.email().trim().toLowerCase(Locale.ROOT));
        if (login.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72 ||
            !passwords.matches(login.password(), user.map(u -> u.passwordHash).orElse(dummyHash)) ||
            user.isEmpty() || !user.get().enabled) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos.");
        }
        start(user.get(), response);
    }

    private void start(Operator operator, HttpServletResponse response) {
        var now = Instant.now();
        var duration = Duration.ofHours(8);
        var claims = JwtClaimsSet.builder().subject(operator.id.toString())
            .issuedAt(now).expiresAt(now.plus(duration)).claim("restaurant", operator.restaurantId)
            .claim("version", operator.sessionVersion).build();
        var header = JwsHeader.with(MacAlgorithm.HS256).build();
        var token = encoder.encode(JwtEncoderParameters.from(header, claims));
        cookie(response, token.getTokenValue(), duration);
    }

    @DeleteMapping("/session")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void logout(HttpServletResponse response) {
        cookie(response, "", Duration.ZERO);
    }

    private void cookie(HttpServletResponse response, String value, Duration duration) {
        var cookie = ResponseCookie.from(SecurityConfig.COOKIE, value)
            .maxAge(duration).path("/api/v1").sameSite("Strict").httpOnly(true).secure(secure).build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
