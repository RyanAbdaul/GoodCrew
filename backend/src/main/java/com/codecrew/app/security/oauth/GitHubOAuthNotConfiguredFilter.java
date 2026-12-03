package com.codecrew.app.security.oauth;

import java.io.IOException;
import java.util.function.Supplier;

import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.UriComponentsBuilder;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Stops "Continue with GitHub" before the browser is sent to GitHub when the server has no
 * client secret. Without this the user signs in on GitHub only to be bounced back with an
 * unhelpful token error. Redirects to the SPA with {@code error=invalid_client}, which the auth
 * page explains as "not configured on the server".
 */
public class GitHubOAuthNotConfiguredFilter extends OncePerRequestFilter {

    static final String START_PATH = "/oauth2/authorization/github";

    private final Supplier<String> clientSecret;
    private final String frontendFailureUrl;

    public GitHubOAuthNotConfiguredFilter(Supplier<String> clientSecret, String frontendFailureUrl) {
        this.clientSecret = clientSecret;
        this.frontendFailureUrl = frontendFailureUrl;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !START_PATH.equals(request.getRequestURI().substring(request.getContextPath().length()));
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain
    ) throws ServletException, IOException {
        String secret = clientSecret.get();
        if (secret == null || secret.isBlank() || secret.startsWith("${")) {
            String target = UriComponentsBuilder.fromUriString(frontendFailureUrl)
                    .queryParam("error", "invalid_client")
                    .build()
                    .encode()
                    .toUriString();
            response.sendRedirect(target);
            return;
        }
        chain.doFilter(request, response);
    }
}
