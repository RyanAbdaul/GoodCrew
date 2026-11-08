package com.codecrew.app.security.oauth;

import com.codecrew.app.config.OAuthProperties;
import com.codecrew.app.dto.auth.response.AuthResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.service.AuthenticationService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.util.UUID;

/*
 * Turns a successful GitHub login into the app's own JWT pair and hands it to the SPA via
 * a single-use code, then redirects to the configured frontend route.
 */
@Component
@RequiredArgsConstructor
public class OAuth2LoginSuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final AuthenticationService authenticationService;
    private final OAuthCodeStore codeStore;
    private final OAuthProperties properties;

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException {
        try {
            UUID userId = localUserId(authentication);
            User user = userRepository.findById(userId)
                    .orElseThrow(() -> new IllegalStateException("OAuth user no longer exists"));

            AuthResponse tokens = authenticationService.issueTokens(user);
            String code = codeStore.issue(tokens);
            String target = UriComponentsBuilder
                    .fromUriString(properties.frontendSuccessUrl())
                    .queryParam("code", code)
                    .build()
                    .encode()
                    .toUriString();

            getRedirectStrategy().sendRedirect(request, response, target);
        } catch (RuntimeException ex) {
            getRedirectStrategy().sendRedirect(
                    request,
                    response,
                    failureUrl("oauth_callback_failed")
            );
        }
    }

    private UUID localUserId(Authentication authentication) {
        if (authentication.getPrincipal() instanceof OAuth2User oauth2User) {
            Object localUserId = oauth2User.getAttribute(
                    GitHubOAuth2UserService.LOCAL_USER_ID_ATTRIBUTE
            );
            if (localUserId != null) {
                return UUID.fromString(localUserId.toString());
            }
        }

        throw new IllegalStateException("OAuth principal does not carry a local user id");
    }

    private String failureUrl(String reason) {
        return UriComponentsBuilder
                .fromUriString(properties.frontendFailureUrl())
                .queryParam("error", reason)
                .build()
                .encode()
                .toUriString();
    }
}
