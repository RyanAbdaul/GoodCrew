package com.codecrew.app.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/**
 * Browser-facing settings for the OAuth2 sign-in flow.
 *
 * <p>The backend finishes the GitHub handshake and then redirects to the SPA with a
 * single-use code, which the SPA exchanges for the app's normal JWT pair.
 */
@ConfigurationProperties(prefix = "app.oauth")
public record OAuthProperties(
        String frontendSuccessUrl,
        String frontendFailureUrl,
        Duration codeTtl
) {
}
