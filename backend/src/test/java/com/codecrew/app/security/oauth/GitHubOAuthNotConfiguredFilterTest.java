package com.codecrew.app.security.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class GitHubOAuthNotConfiguredFilterTest {

    private static final String FAILURE_URL = "http://localhost:5173/auth";

    private static MockHttpServletRequest request(String uri) {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", uri);
        request.setRequestURI(uri);
        return request;
    }

    @Test
    void redirectsToTheSpaWhenTheSecretIsMissing() throws Exception {
        // Arrange
        GitHubOAuthNotConfiguredFilter filter = new GitHubOAuthNotConfiguredFilter(() -> "", FAILURE_URL);
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        // Act
        filter.doFilter(request("/oauth2/authorization/github"), response, chain);

        // Assert
        assertEquals(FAILURE_URL + "?error=invalid_client", response.getRedirectedUrl());
        assertNull(chain.getRequest());
    }

    @Test
    void continuesToGitHubWhenTheSecretIsSet() throws Exception {
        // Arrange
        GitHubOAuthNotConfiguredFilter filter =
                new GitHubOAuthNotConfiguredFilter(() -> "configured-secret", FAILURE_URL);
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        // Act
        filter.doFilter(request("/oauth2/authorization/github"), response, chain);

        // Assert
        assertNull(response.getRedirectedUrl());
        assertNotNull(chain.getRequest());
    }

    @Test
    void ignoresOtherPaths() throws Exception {
        // Arrange
        GitHubOAuthNotConfiguredFilter filter = new GitHubOAuthNotConfiguredFilter(() -> "", FAILURE_URL);
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();

        // Act
        filter.doFilter(request("/api/v1/auth/me"), response, chain);

        // Assert
        assertNull(response.getRedirectedUrl());
        assertNotNull(chain.getRequest());
    }
}
