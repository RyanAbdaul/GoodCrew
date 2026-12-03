package com.codecrew.app.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.client.endpoint.OAuth2AuthorizationCodeGrantRequest;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.core.AuthorizationGrantType;
import org.springframework.security.oauth2.core.OAuth2AuthorizationException;
import org.springframework.security.oauth2.core.endpoint.OAuth2AccessTokenResponse;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationExchange;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationResponse;

import com.sun.net.httpserver.HttpServer;

/** Exercises the real token client against a local stand-in for GitHub's token endpoint. */
class GitHubTokenResponseClientTest {

    private HttpServer server;
    private volatile String replyBody;

    @BeforeEach
    void startServer() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/login/oauth/access_token", exchange -> {
            byte[] body = replyBody.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
            exchange.sendResponseHeaders(200, body.length); // GitHub replies 200 even on errors
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private OAuth2AuthorizationCodeGrantRequest grantRequest() {
        String base = "http://127.0.0.1:" + server.getAddress().getPort();
        ClientRegistration registration = ClientRegistration.withRegistrationId("github")
                .clientId("client-id")
                .clientSecret("client-secret")
                .authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
                .redirectUri("http://localhost:8080/login/oauth2/code/github")
                .authorizationUri(base + "/login/oauth/authorize")
                .tokenUri(base + "/login/oauth/access_token")
                .build();
        OAuth2AuthorizationRequest authorizationRequest = OAuth2AuthorizationRequest.authorizationCode()
                .authorizationUri(registration.getProviderDetails().getAuthorizationUri())
                .clientId("client-id")
                .redirectUri(registration.getRedirectUri())
                .state("state")
                .build();
        OAuth2AuthorizationResponse authorizationResponse = OAuth2AuthorizationResponse.success("code")
                .redirectUri(registration.getRedirectUri())
                .state("state")
                .build();
        return new OAuth2AuthorizationCodeGrantRequest(
                registration, new OAuth2AuthorizationExchange(authorizationRequest, authorizationResponse));
    }

    @Test
    void surfacesGitHubsOwnErrorCode() {
        // Arrange
        replyBody = "{\"error\":\"incorrect_client_credentials\","
                + "\"error_description\":\"The client_id and/or client_secret passed are incorrect.\"}";

        // Act
        OAuth2AuthorizationException ex = assertThrows(
                OAuth2AuthorizationException.class,
                () -> SecurityConfig.githubTokenResponseClient().getTokenResponse(grantRequest()));

        // Assert
        assertEquals("incorrect_client_credentials", ex.getError().getErrorCode());
    }

    @Test
    void stillParsesASuccessfulTokenResponse() {
        // Arrange
        replyBody = "{\"access_token\":\"gho_test\",\"token_type\":\"bearer\",\"scope\":\"read:user\"}";

        // Act
        OAuth2AccessTokenResponse response =
                SecurityConfig.githubTokenResponseClient().getTokenResponse(grantRequest());

        // Assert
        assertEquals("gho_test", response.getAccessToken().getTokenValue());
    }
}
