package com.codecrew.app.security.oauth;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;

import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;

/**
 * Reads the primary, verified email from GitHub. The default {@code /user} response only
 * contains a public email, so accounts with a private email need this extra call.
 */
@Slf4j
@Component
public class GitHubEmailClient {

    private static final String EMAILS_URL = "https://api.github.com/user/emails";
    private static final Duration TIMEOUT = Duration.ofSeconds(5);

    /** Sent to the SPA when a GitHub App lacks the "Email addresses" (read) account permission. */
    static final String EMAIL_PERMISSION_MISSING = "email_permission_missing";

    private final RestClient restClient;
    private final String emailsUrl;

    public GitHubEmailClient() {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(TIMEOUT);
        requestFactory.setReadTimeout(TIMEOUT);
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
        this.emailsUrl = EMAILS_URL;
    }

    GitHubEmailClient(RestClient restClient, String emailsUrl) {
        this.restClient = restClient;
        this.emailsUrl = emailsUrl;
    }

    public Optional<String> primaryVerifiedEmail(String accessToken) {
        try {
            GitHubEmail[] emails = restClient
                    .get()
                    .uri(emailsUrl)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                    .header(HttpHeaders.ACCEPT, "application/vnd.github+json")
                    .retrieve()
                    .body(GitHubEmail[].class);

            if (emails == null) {
                return Optional.empty();
            }

            return Arrays.stream(emails)
                    .filter(GitHubEmail::primary)
                    .filter(GitHubEmail::verified)
                    .map(GitHubEmail::email)
                    .filter(email -> !email.isBlank())
                    .findFirst();
        } catch (HttpClientErrorException.Forbidden ex) {
            // GitHub Apps need the "Email addresses" account permission for /user/emails;
            // without it GitHub answers 403 "Resource not accessible by integration".
            log.warn("GitHub denied access to the user's emails (403). If this is a GitHub App, "
                    + "grant Account permissions > Email addresses: Read-only.");
            throw new OAuth2AuthenticationException(new OAuth2Error(
                    EMAIL_PERMISSION_MISSING,
                    "GitHub did not allow reading the account's email addresses",
                    null));
        } catch (RestClientException ex) {
            log.warn("Could not read GitHub emails: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    public record GitHubEmail(String email, boolean primary, boolean verified) {
    }
}
