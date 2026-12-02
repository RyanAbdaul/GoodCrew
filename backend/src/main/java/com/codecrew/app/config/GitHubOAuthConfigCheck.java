package com.codecrew.app.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Makes a missing GitHub OAuth secret obvious at boot instead of at the first "Continue with
 * GitHub" click, and prints the callback URL that must match the OAuth App setting.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GitHubOAuthConfigCheck {

    static final String CLIENT_SECRET_PROPERTY =
            "spring.security.oauth2.client.registration.github.client-secret";
    static final String REDIRECT_URI_PROPERTY =
            "spring.security.oauth2.client.registration.github.redirect-uri";

    private final Environment environment;

    @EventListener(ApplicationReadyEvent.class)
    public void reportConfiguration() {
        String secret = resolveSecret();

        if (secret.isBlank() || secret.startsWith("${")) {
            log.warn("""
                    GitHub sign-in is NOT configured: set GITHUB_CLIENT_SECRET in backend/.env \
                    (copy backend/.env.example). Sign-in will fail with invalid_client until then.""");
            return;
        }

        log.info("GitHub sign-in configured. Callback URL: {} (must match the OAuth App exactly).",
                environment.getProperty(REDIRECT_URI_PROPERTY, "unset"));
    }

    /**
     * The secret is declared as an unresolvable {@code ${GITHUB_CLIENT_SECRET}} placeholder when
     * it is not configured, and the environment throws while resolving it. Treat that as missing
     * instead of failing the whole application at startup.
     */
    private String resolveSecret() {
        try {
            return environment.getProperty(CLIENT_SECRET_PROPERTY, "");
        } catch (RuntimeException ex) {
            return "";
        }
    }
}
