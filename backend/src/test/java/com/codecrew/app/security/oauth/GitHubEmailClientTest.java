package com.codecrew.app.security.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.web.client.RestClient;

import com.sun.net.httpserver.HttpServer;

/** Runs the email client against a local stand-in for {@code GET /user/emails}. */
class GitHubEmailClientTest {

    private HttpServer server;
    private volatile int status;
    private volatile String replyBody;

    @BeforeEach
    void startServer() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/user/emails", exchange -> {
            byte[] body = replyBody.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
            exchange.sendResponseHeaders(status, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private GitHubEmailClient client() {
        String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/user/emails";
        return new GitHubEmailClient(RestClient.create(), url);
    }

    @Test
    void returnsThePrimaryVerifiedEmail() {
        // Arrange
        status = 200;
        replyBody = """
                [{"email":"old@example.com","primary":false,"verified":true},
                 {"email":"ada@example.com","primary":true,"verified":true}]""";

        // Act
        Optional<String> email = client().primaryVerifiedEmail("token");

        // Assert
        assertEquals(Optional.of("ada@example.com"), email);
    }

    @Test
    void reportsAMissingGitHubAppEmailPermission() {
        // Arrange: what GitHub returns when a GitHub App lacks "Email addresses: Read-only".
        status = 403;
        replyBody = "{\"message\":\"Resource not accessible by integration\",\"status\":\"403\"}";

        // Act
        OAuth2AuthenticationException ex = assertThrows(
                OAuth2AuthenticationException.class,
                () -> client().primaryVerifiedEmail("token"));

        // Assert
        assertEquals(GitHubEmailClient.EMAIL_PERMISSION_MISSING, ex.getError().getErrorCode());
    }

    @Test
    void treatsOtherFailuresAsNoEmail() {
        // Arrange
        status = 500;
        replyBody = "{}";

        // Act
        Optional<String> email = client().primaryVerifiedEmail("token");

        // Assert
        assertEquals(Optional.empty(), email);
    }
}
