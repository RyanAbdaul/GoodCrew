package com.codecrew.app.security.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.URI;
import java.nio.charset.StandardCharsets;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.http.client.MockClientHttpRequest;
import org.springframework.mock.http.client.MockClientHttpResponse;
import org.springframework.http.client.ClientHttpResponse;
import org.springframework.util.StreamUtils;

class GitHubTokenErrorInterceptorTest {

    private final GitHubTokenErrorInterceptor interceptor = new GitHubTokenErrorInterceptor();
    private final MockClientHttpRequest request =
            new MockClientHttpRequest(HttpMethod.POST, URI.create("https://github.com/login/oauth/access_token"));

    private static MockClientHttpResponse json(String body, HttpStatus status) {
        MockClientHttpResponse response =
                new MockClientHttpResponse(body.getBytes(StandardCharsets.UTF_8), status);
        response.getHeaders().setContentType(MediaType.APPLICATION_JSON);
        return response;
    }

    @Test
    void rewritesA200ErrorReplyTo400AndKeepsTheBody() throws Exception {
        // Arrange
        String body = "{\"error\":\"incorrect_client_credentials\",\"error_description\":\"bad\"}";

        // Act
        ClientHttpResponse result = interceptor.intercept(
                request, new byte[0], (req, b) -> json(body, HttpStatus.OK));

        // Assert
        assertEquals(HttpStatus.BAD_REQUEST, result.getStatusCode());
        assertEquals(body, StreamUtils.copyToString(result.getBody(), StandardCharsets.UTF_8));
    }

    @Test
    void leavesASuccessfulTokenReplyUntouched() throws Exception {
        // Arrange
        String body = "{\"access_token\":\"abc\",\"token_type\":\"bearer\",\"scope\":\"read:user\"}";

        // Act
        ClientHttpResponse result = interceptor.intercept(
                request, new byte[0], (req, b) -> json(body, HttpStatus.OK));

        // Assert
        assertEquals(HttpStatus.OK, result.getStatusCode());
        assertEquals(body, StreamUtils.copyToString(result.getBody(), StandardCharsets.UTF_8));
    }

    @Test
    void passesNonSuccessResponsesThrough() throws Exception {
        // Arrange
        MockClientHttpResponse upstream = json("{\"error\":\"x\"}", HttpStatus.UNAUTHORIZED);

        // Act
        ClientHttpResponse result = interceptor.intercept(request, new byte[0], (req, b) -> upstream);

        // Assert
        assertSame(upstream, result);
    }

    @Test
    void detectsOnlyANonBlankErrorField() {
        assertTrue(GitHubTokenErrorInterceptor.hasErrorField(
                "{\"error\":\"bad_verification_code\"}".getBytes(StandardCharsets.UTF_8)));
        assertFalse(GitHubTokenErrorInterceptor.hasErrorField(
                "{\"error\":\"\"}".getBytes(StandardCharsets.UTF_8)));
        assertFalse(GitHubTokenErrorInterceptor.hasErrorField(
                "not json".getBytes(StandardCharsets.UTF_8)));
        assertFalse(GitHubTokenErrorInterceptor.hasErrorField(new byte[0]));
    }
}
