package com.codecrew.app.controller;

import com.codecrew.app.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.chat.insecure-handshake=false"
)
class ChatHandshakeSecuredIntegrationTest {

    @LocalServerPort
    private int port;

    @Test
    void requiresAuthenticationWhenInsecureHandshakeIsNotEnabled() throws Exception {
        // Arrange
        HttpRequest request = HttpRequest
                .newBuilder(URI.create("http://localhost:" + port + "/chat/info"))
                .header("Origin", "http://localhost:5181")
                .GET()
                .build();

        // Act
        HttpResponse<String> response = HttpClient.newHttpClient()
                .send(request, HttpResponse.BodyHandlers.ofString());

        // Assert
        assertEquals(401, response.statusCode());
    }
}
