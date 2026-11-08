package com.codecrew.app.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * Chat (STOMP over WebSocket) configuration.
 *
 * <p>{@code insecureHandshake} opens the HTTP SockJS handshake at {@code /chat/**}. The browser
 * cannot attach an {@code Authorization} header to a WebSocket upgrade, so this is enabled by
 * default in {@code application.yaml}. STOMP {@code CONNECT} and {@code SUBSCRIBE} frames are
 * still authenticated independently. Set {@code APP_CHAT_INSECURE_HANDSHAKE=false} to require
 * HTTP authentication on the handshake as well.
 */
@ConfigurationProperties(prefix = "app.chat")
public record ChatProperties(
        boolean insecureHandshake,
        List<String> allowedOrigins
) {
}
