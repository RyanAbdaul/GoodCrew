package com.codecrew.app.security.oauth;

import com.codecrew.app.entity.User;
import com.codecrew.app.service.OAuthAccountService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class GitHubOAuth2UserServiceTest {

    @Mock
    private GitHubEmailClient emailClient;

    @Mock
    private OAuthAccountService accountService;

    @Mock
    private OAuth2UserService<OAuth2UserRequest, OAuth2User> githubUserLoader;

    @Mock
    private OAuth2UserRequest userRequest;

    @Test
    void usesThePublicEmailAndExposesTheLocalUserId() {
        // Arrange
        User user = localUser();
        when(accountService.linkOrCreate("github", "42", "Ada Lovelace", "ada@example.com"))
                .thenReturn(user);
        when(githubUserLoader.loadUser(userRequest)).thenReturn(githubUser(
                Map.of("id", 42, "login", "ada", "name", "Ada Lovelace", "email", "ada@example.com")
        ));

        // Act
        OAuth2User result = service().loadUser(userRequest);

        // Assert
        assertEquals(user.getId().toString(), result.getAttribute("local_user_id"));
        assertEquals(42, (Integer) result.getAttribute("id"));
    }

    @Test
    void fallsBackToTheVerifiedEmailEndpointWhenEmailIsPrivate() {
        // Arrange
        User user = localUser();
        OAuth2AccessToken accessToken = accessToken();
        when(userRequest.getAccessToken()).thenReturn(accessToken);
        when(emailClient.primaryVerifiedEmail("github-token")).thenReturn(Optional.of("ada@example.com"));
        when(accountService.linkOrCreate("github", "42", "Ada Lovelace", "ada@example.com"))
                .thenReturn(user);
        when(githubUserLoader.loadUser(userRequest)).thenReturn(githubUser(
                Map.of("id", 42, "login", "ada", "name", "Ada Lovelace")
        ));

        // Act
        OAuth2User result = service().loadUser(userRequest);

        // Assert
        assertEquals(user.getId().toString(), result.getAttribute("local_user_id"));
    }

    @Test
    void rejectsAccountsWithoutAVerifiedEmail() {
        // Arrange
        when(userRequest.getAccessToken()).thenReturn(accessToken());
        when(emailClient.primaryVerifiedEmail("github-token")).thenReturn(Optional.empty());
        when(githubUserLoader.loadUser(userRequest)).thenReturn(githubUser(
                Map.of("id", 42, "login", "ada", "name", "Ada Lovelace")
        ));

        // Act
        OAuth2AuthenticationException exception = assertThrows(
                OAuth2AuthenticationException.class,
                () -> service().loadUser(userRequest)
        );

        // Assert
        assertEquals("email_not_found", exception.getError().getErrorCode());
    }

    private GitHubOAuth2UserService service() {
        return new GitHubOAuth2UserService(emailClient, accountService, githubUserLoader);
    }

    private OAuth2AccessToken accessToken() {
        return new OAuth2AccessToken(
                OAuth2AccessToken.TokenType.BEARER,
                "github-token",
                Instant.now(),
                Instant.now().plusSeconds(300)
        );
    }

    private DefaultOAuth2User githubUser(Map<String, Object> attributes) {
        return new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                attributes,
                "id"
        );
    }

    private User localUser() {
        User user = User.createOAuth("Ada Lovelace", "ada@example.com", "github", "42");
        user.setId(UUID.randomUUID());
        return user;
    }
}
