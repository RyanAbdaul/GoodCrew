package com.codecrew.app.security.oauth;

import com.codecrew.app.config.OAuthProperties;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationFailureHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.util.Set;

/**
 * Sends GitHub login failures back to the SPA instead of rendering a Whitelabel error page.
 *
 * <p>The reason is logged (error code only, never tokens or the client secret) and a short,
 * allow-listed code is forwarded to the SPA so the auth page can explain what went wrong.
 */
@Slf4j
@Component
public class OAuth2LoginFailureHandler extends SimpleUrlAuthenticationFailureHandler {

    /** Codes the SPA knows how to explain. Anything else collapses to {@code oauth_failed}. */
    private static final Set<String> FORWARDED_CODES = Set.of(
            "access_denied",
            "account_conflict",
            "email_not_found",
            GitHubEmailClient.EMAIL_PERMISSION_MISSING,
            "invalid_client",
            "invalid_token_response",
            "authorization_request_not_found",
            // GitHub's own token-exchange errors, surfaced by GitHubTokenErrorInterceptor.
            "incorrect_client_credentials",
            "redirect_uri_mismatch",
            "bad_verification_code"
    );

    static final String GENERIC_CODE = "oauth_failed";

    private final OAuthProperties properties;

    public OAuth2LoginFailureHandler(OAuthProperties properties) {
        this.properties = properties;
    }

    @Override
    public void onAuthenticationFailure(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException exception
    ) throws IOException {
        String reason = reasonFor(exception);
        log.warn("GitHub sign-in failed: reason={} cause={}", reason, describe(exception));

        String target = UriComponentsBuilder
                .fromUriString(properties.frontendFailureUrl())
                .queryParam("error", reason)
                .build()
                .encode()
                .toUriString();

        getRedirectStrategy().sendRedirect(request, response, target);
    }

    private String reasonFor(AuthenticationException exception) {
        if (exception instanceof OAuth2AuthenticationException oauthException) {
            String code = oauthException.getError().getErrorCode();
            return FORWARDED_CODES.contains(code) ? code : GENERIC_CODE;
        }
        return GENERIC_CODE;
    }

    private String describe(AuthenticationException exception) {
        if (exception instanceof OAuth2AuthenticationException oauthException) {
            return oauthException.getError().getErrorCode()
                    + " (" + oauthException.getError().getDescription() + ")";
        }
        return exception.getClass().getSimpleName();
    }
}
