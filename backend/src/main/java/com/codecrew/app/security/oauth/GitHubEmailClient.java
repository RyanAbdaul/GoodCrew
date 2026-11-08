package com.codecrew.app.security.oauth;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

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

    private final RestClient restClient;

    public GitHubEmailClient() {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(TIMEOUT);
        requestFactory.setReadTimeout(TIMEOUT);
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
    }

    public Optional<String> primaryVerifiedEmail(String accessToken) {
        try {
            GitHubEmail[] emails = restClient
                    .get()
                    .uri(EMAILS_URL)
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
        } catch (RestClientException ex) {
            log.warn("Could not read GitHub emails: {}", ex.getMessage());
            return Optional.empty();
        }
    }

    public record GitHubEmail(String email, boolean primary, boolean verified) {
    }
}
