package com.codecrew.app.security.oauth;

import com.codecrew.app.config.OAuthProperties;
import com.codecrew.app.dto.auth.response.AuthResponse;
import com.codecrew.app.dto.user.response.UserResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.service.AuthenticationService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OAuth2LoginSuccessHandlerTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private AuthenticationService authenticationService;

    @Mock
    private OAuthCodeStore codeStore;

    @Mock
    private OAuthProperties properties;

    @Test
    void redirectsToTheFrontendWithASingleUseCode() throws Exception {
        // Arrange
        User user = localUser();
        AuthResponse tokens = AuthResponse.of(
                "access-token",
                "refresh-token",
                900,
                604800,
                UserResponse.from(user)
        );
        when(properties.frontendSuccessUrl()).thenReturn("http://localhost:5175/auth/callback");
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(authenticationService.issueTokens(user)).thenReturn(tokens);
        when(codeStore.issue(tokens)).thenReturn("abc123");
        MockHttpServletResponse response = new MockHttpServletResponse();

        // Act
        handler().onAuthenticationSuccess(
                new MockHttpServletRequest(),
                response,
                authentication(user.getId())
        );

        // Assert
        assertNotNull(response.getRedirectedUrl());
        assertEquals(
                "http://localhost:5175/auth/callback?code=abc123",
                response.getRedirectedUrl()
        );
    }

    @Test
    void redirectsToTheFailurePageWhenThePrincipalIsIncomplete() throws Exception {
        // Arrange
        when(properties.frontendFailureUrl()).thenReturn("http://localhost:5175/auth");
        OAuth2User principal = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("id", 42),
                "id"
        );
        MockHttpServletResponse response = new MockHttpServletResponse();

        // Act
        handler().onAuthenticationSuccess(
                new MockHttpServletRequest(),
                response,
                new OAuth2AuthenticationToken(principal, principal.getAuthorities(), "github")
        );

        // Assert
        assertEquals(
                "http://localhost:5175/auth?error=oauth_callback_failed",
                response.getRedirectedUrl()
        );
    }

    private OAuth2LoginSuccessHandler handler() {
        return new OAuth2LoginSuccessHandler(
                userRepository,
                authenticationService,
                codeStore,
                properties
        );
    }

    private OAuth2AuthenticationToken authentication(UUID userId) {
        OAuth2User principal = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("id", 42, "local_user_id", userId.toString()),
                "id"
        );
        return new OAuth2AuthenticationToken(principal, principal.getAuthorities(), "github");
    }

    private User localUser() {
        User user = User.createOAuth("Ada Lovelace", "ada@example.com", "github", "42");
        user.setId(UUID.randomUUID());
        return user;
    }
}
