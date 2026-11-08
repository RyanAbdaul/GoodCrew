package com.codecrew.app.service.impl;

import com.codecrew.app.config.JwtProperties;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.JwtService;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class JwtServiceImpl implements JwtService {

    private static final String CLAIM_USER_ID = "userId";
    private static final String CLAIM_ROLES = "roles";
    private static final String CLAIM_TYPE = "type";
    private static final String TYPE_ACCESS = "access";
    private static final String TYPE_REFRESH = "refresh";

    private final JwtProperties properties;

    private SecretKey signingKey() {
        return Keys.hmacShaKeyFor(Decoders.BASE64.decode(properties.apiKey()));
    }

    @Override
    public String generateAccessToken(User user) {
        return buildToken(user, TYPE_ACCESS, properties.accessExpiration());
    }

    @Override
    public String generateRefreshToken(User user) {
        return buildToken(user, TYPE_REFRESH, properties.refreshExpiration());
    }

    @Override
    public Claims decodeToken(String token) {
        return Jwts.parser()
                .verifyWith(signingKey())
                .requireIssuer(properties.issuer())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    @Override
    public boolean isValidAccessToken(String token, UserDetails userDetails) {
        try {
            Claims claims = decodeToken(token);
            return TYPE_ACCESS.equals(claims.get(CLAIM_TYPE, String.class))
                    && claims.getSubject() != null
                    && claims.getSubject().equals(userDetails.getUsername())
                    && claims.getExpiration().after(new Date());
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    @Override
    public boolean isValidRefreshToken(String token) {
        try {
            Claims claims = decodeToken(token);
            return TYPE_REFRESH.equals(claims.get(CLAIM_TYPE, String.class))
                    && claims.getSubject() != null
                    && claims.getExpiration().after(new Date());
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    @Override
    public String extractUsername(String token) {
        return decodeToken(token).getSubject();
    }

    @Override
    public UUID extractUserId(String token) {
        return UUID.fromString(decodeToken(token).get(CLAIM_USER_ID, String.class));
    }

    @Override
    public long accessTokenSeconds() {
        return properties.accessExpiration().toSeconds();
    }

    @Override
    public long refreshTokenSeconds() {
        return properties.refreshExpiration().toSeconds();
    }

    private String buildToken(User user, String type, Duration expiration) {
        Instant now = Instant.now();
        return Jwts.builder()
                .issuer(properties.issuer())
                .subject(user.getUsername())
                .claim(CLAIM_USER_ID, user.getId().toString())
                .claim(CLAIM_ROLES, user.getRoles().stream().map(Enum::name).toList())
                .claim(CLAIM_TYPE, type)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(expiration)))
                .signWith(signingKey())
                .compact();
    }
}
