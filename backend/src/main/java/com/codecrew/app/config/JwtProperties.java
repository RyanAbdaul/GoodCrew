package com.codecrew.app.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "jwt")
public record JwtProperties(
        String apiKey,
        Duration accessExpiration,
        Duration refreshExpiration,
        String issuer
) {
}
