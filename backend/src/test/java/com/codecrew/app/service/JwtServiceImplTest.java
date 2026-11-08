package com.codecrew.app.service;

import com.codecrew.app.config.JwtProperties;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.impl.JwtServiceImpl;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class JwtServiceImplTest {

    private static final String API_KEY = "Pavde+xXvyv++RI8GKxyduLwA037cMnfiFeypq4NZFg";
    private static final String ISSUER = "codecrew-test";

    private final JwtServiceImpl jwtService = new JwtServiceImpl(
            new JwtProperties(API_KEY, Duration.ofMinutes(15), Duration.ofDays(7), ISSUER));

    @Test
    void generatesAndDecodesAccessToken() {
        User user = user();

        String token = jwtService.generateAccessToken(user);
        Claims claims = jwtService.decodeToken(token);

        assertEquals(user.getEmail(), claims.getSubject());
        assertEquals(user.getId().toString(), claims.get("userId", String.class));
        assertEquals("access", claims.get("type", String.class));
        assertEquals(ISSUER, claims.getIssuer());
        assertTrue(jwtService.isValidAccessToken(token, user));
        assertFalse(jwtService.isValidRefreshToken(token));
    }

    @Test
    void generatesRefreshTokenThatCannotActAsAccessToken() {
        User user = user();

        String token = jwtService.generateRefreshToken(user);

        assertTrue(jwtService.isValidRefreshToken(token));
        assertFalse(jwtService.isValidAccessToken(token, user));
        assertEquals("refresh", jwtService.decodeToken(token).get("type", String.class));
    }

    @Test
    void rejectsTamperedToken() {
        User user = user();
        String token = jwtService.generateAccessToken(user);
        String tampered = token.substring(0, token.length() - 2)
                + (token.endsWith("aa") ? "bb" : "aa");

        assertThrows(JwtException.class, () -> jwtService.decodeToken(tampered));
        assertFalse(jwtService.isValidAccessToken(tampered, user));
    }

    @Test
    void rejectsExpiredToken() {
        JwtServiceImpl shortLivedService = new JwtServiceImpl(
                new JwtProperties(API_KEY, Duration.ofSeconds(-1), Duration.ofDays(7), ISSUER));
        User user = user();
        String token = shortLivedService.generateAccessToken(user);

        assertThrows(JwtException.class, () -> shortLivedService.decodeToken(token));
        assertFalse(shortLivedService.isValidAccessToken(token, user));
    }

    @Test
    void rejectsTokenForDifferentUser() {
        User tokenOwner = user();
        User otherUser = user();
        otherUser.setEmail("grace@example.com");

        String token = jwtService.generateAccessToken(tokenOwner);

        assertFalse(jwtService.isValidAccessToken(token, otherUser));
    }

    private User user() {
        User user = User.create("Ada Lovelace", "ada@example.com", "password-hash");
        user.setId(UUID.randomUUID());
        return user;
    }
}
