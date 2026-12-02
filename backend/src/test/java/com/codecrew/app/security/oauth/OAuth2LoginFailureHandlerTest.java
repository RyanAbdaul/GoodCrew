package com.codecrew.app.security.oauth;

import com.codecrew.app.config.OAuthProperties;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;

import static org.junit.jupiter.api.Assertions.assertEquals;

class OAuth2LoginFailureHandlerTest {

    private final OAuthProperties properties = Mockito.mock(OAuthProperties.class);

    @Test
    void forwardsTheOAuth2ErrorCodeToTheFrontend() throws Exception {
        // Arrange
        Mockito.when(properties.frontendFailureUrl()).thenReturn("http://localhost:5173/auth");
        OAuth2LoginFailureHandler handler = new OAuth2LoginFailureHandler(properties);
        MockHttpServletResponse response = new MockHttpServletResponse();
        OAuth2AuthenticationException failure = new OAuth2AuthenticationException(
                new OAuth2Error("invalid_client", "Bad credentials", null)
        );

        // Act
        handler.onAuthenticationFailure(new MockHttpServletRequest(), response, failure);

        // Assert
        assertEquals("http://localhost:5173/auth?error=invalid_client", response.getRedirectedUrl());
    }

    @Test
    void collapsesUnknownCodesToTheGenericReason() throws Exception {
        // Arrange
        Mockito.when(properties.frontendFailureUrl()).thenReturn("http://localhost:5173/auth");
        OAuth2LoginFailureHandler handler = new OAuth2LoginFailureHandler(properties);
        MockHttpServletResponse response = new MockHttpServletResponse();
        OAuth2AuthenticationException failure = new OAuth2AuthenticationException(
                new OAuth2Error("some_provider_detail", "detail", null)
        );

        // Act
        handler.onAuthenticationFailure(new MockHttpServletRequest(), response, failure);

        // Assert
        assertEquals("http://localhost:5173/auth?error=oauth_failed", response.getRedirectedUrl());
    }

    @Test
    void redirectsNonOAuthExceptionsWithTheGenericReason() throws Exception {
        // Arrange
        Mockito.when(properties.frontendFailureUrl()).thenReturn("http://localhost:5173/auth");
        OAuth2LoginFailureHandler handler = new OAuth2LoginFailureHandler(properties);
        MockHttpServletResponse response = new MockHttpServletResponse();

        // Act
        handler.onAuthenticationFailure(
                new MockHttpServletRequest(),
                response,
                new BadCredentialsException("boom")
        );

        // Assert
        assertEquals("http://localhost:5173/auth?error=oauth_failed", response.getRedirectedUrl());
    }
}
