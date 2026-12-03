package com.codecrew.app.client;

import com.codecrew.app.exception.RepositoryAccessDeniedException;
import com.codecrew.app.exception.RepositoryNotFoundException;
import com.codecrew.app.exception.RepositoryRateLimitedException;
import com.codecrew.app.exception.RepositoryUnavailableException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Read-only GitHub REST calls used by the repository features.
 *
 * <p>The optional {@code GITHUB_TOKEN} never leaves the server: callers only ever receive
 * repository metadata and file contents. Anonymous access works for public repositories but is
 * limited to 60 requests per hour, so responses are cached by the service layer.
 */
@Slf4j
@Component
public class GitHubRepositoryClient {

    private static final String API = "https://api.github.com";
    private static final String ACCEPT_JSON = "application/vnd.github+json";
    private static final String API_VERSION = "2022-11-28";
    private static final Duration TIMEOUT = Duration.ofSeconds(8);

    private final RestClient restClient;
    private final String token;
    private final GitHubAppAuth appAuth;

    public GitHubRepositoryClient(@Value("${GITHUB_TOKEN:}") String token, GitHubAppAuth appAuth) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(TIMEOUT);
        requestFactory.setReadTimeout(TIMEOUT);
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
        this.token = token == null ? "" : token.trim();
        this.appAuth = appAuth;
    }

    public GitHubRepository repository(String owner, String name) {
        Map<String, Object> body = getJson(
                URI.create(API + "/repos/" + segment(owner) + "/" + segment(name)),
                tokenFor(owner, name)
        );

        return new GitHubRepository(
                text(body.get("owner"), "login", owner),
                text(body, "name", name),
                text(body, "full_name", owner + "/" + name),
                text(body, "html_url", "https://github.com/" + owner + "/" + name),
                text(body, "default_branch", "main"),
                Boolean.TRUE.equals(body.get("private"))
        );
    }

    public List<GitHubTreeEntry> tree(String owner, String name, String ref) {
        Map<String, Object> body = getJson(URI.create(
                API + "/repos/" + segment(owner) + "/" + segment(name)
                        + "/git/trees/" + segment(ref) + "?recursive=1"
        ), tokenFor(owner, name));

        Object rawTree = body.get("tree");
        if (!(rawTree instanceof List<?> entries)) {
            return List.of();
        }

        List<GitHubTreeEntry> result = new ArrayList<>(entries.size());
        for (Object rawEntry : entries) {
            if (rawEntry instanceof Map<?, ?> entry) {
                result.add(new GitHubTreeEntry(
                        String.valueOf(entry.get("path")),
                        String.valueOf(entry.get("type")),
                        String.valueOf(entry.get("sha")),
                        entry.get("size") instanceof Number size ? size.intValue() : 0
                ));
            }
        }
        return result;
    }

    public GitHubFile file(String owner, String name, String path, String ref) {
        byte[] content = getRaw(URI.create(
                API + "/repos/" + segment(owner) + "/" + segment(name)
                        + "/contents/" + encodePath(path) + "?ref=" + segment(ref)
        ), tokenFor(owner, name), "application/vnd.github.raw");

        return new GitHubFile(path, content);
    }

    /**
     * The whole repository at {@code ref} as one zip archive (a single GitHub request). GitHub
     * redirects to a short-lived download URL, which the HTTP client follows.
     */
    public byte[] zipball(String owner, String name, String ref) {
        return getRaw(URI.create(
                API + "/repos/" + segment(owner) + "/" + segment(name) + "/zipball/" + segment(ref)
        ), tokenFor(owner, name), ACCEPT_JSON);
    }

    /** Where a Team Lead installs the GitHub App to share a private repository, if configured. */
    public Optional<String> appInstallUrl() {
        return appAuth.installUrl();
    }

    /** GitHub App installation token for this repo, else the server GITHUB_TOKEN, else none. */
    private String tokenFor(String owner, String name) {
        return appAuth.installationToken(owner, name).orElse(token);
    }

    private Map<String, Object> getJson(URI uri, String authToken) {
        try {
            Map<String, Object> body = restClient
                    .get()
                    .uri(uri)
                    .headers(headers -> applyHeaders(headers, authToken))
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
            return body == null ? Map.of() : body;
        } catch (RestClientResponseException ex) {
            throw translate(ex);
        } catch (ResourceAccessException ex) {
            log.warn("GitHub is unreachable: {}", ex.getMessage());
            throw new RepositoryUnavailableException(
                    "Could not reach GitHub. Check the connection and try again.");
        }
    }

    private byte[] getRaw(URI uri, String authToken, String accept) {
        try {
            byte[] body = restClient
                    .get()
                    .uri(uri)
                    .headers(headers -> {
                        applyHeaders(headers, authToken);
                        headers.set(HttpHeaders.ACCEPT, accept);
                    })
                    .retrieve()
                    .body(byte[].class);
            return body == null ? new byte[0] : body;
        } catch (RestClientResponseException ex) {
            throw translate(ex);
        } catch (ResourceAccessException ex) {
            log.warn("GitHub is unreachable: {}", ex.getMessage());
            throw new RepositoryUnavailableException(
                    "Could not reach GitHub. Check the connection and try again.");
        }
    }

    private static void applyHeaders(HttpHeaders headers, String authToken) {
        headers.set(HttpHeaders.ACCEPT, ACCEPT_JSON);
        headers.set("X-GitHub-Api-Version", API_VERSION);
        if (authToken != null && !authToken.isBlank()) {
            headers.set(HttpHeaders.AUTHORIZATION, "Bearer " + authToken);
        }
    }

    private RuntimeException translate(RestClientResponseException ex) {
        HttpStatus status = HttpStatus.resolve(ex.getStatusCode().value());

        if (status == HttpStatus.NOT_FOUND) {
            return new RepositoryNotFoundException("requested repository or file");
        }
        if (status == HttpStatus.TOO_MANY_REQUESTS || rateLimitExhausted(ex)) {
            return new RepositoryRateLimitedException();
        }
        if (status == HttpStatus.FORBIDDEN || status == HttpStatus.UNAUTHORIZED) {
            return new RepositoryAccessDeniedException(
                    "GitHub refused access. For a private repository, install the GoodCrew "
                            + "GitHub App on it first.");
        }

        log.warn("GitHub request failed with status {}", ex.getStatusCode().value());
        return new RepositoryUnavailableException(
                "GitHub returned an unexpected response. Try again in a moment.");
    }

    private boolean rateLimitExhausted(RestClientResponseException ex) {
        String remaining = ex.getResponseHeaders() == null
                ? null
                : ex.getResponseHeaders().getFirst("x-ratelimit-remaining");
        return "0".equals(remaining);
    }

    private static String text(Map<String, Object> body, String key, String fallback) {
        Object value = body.get(key);
        return value instanceof String string && !string.isBlank() ? string : fallback;
    }

    private static String text(Object owner, String key, String fallback) {
        if (owner instanceof Map<?, ?> map && map.get(key) instanceof String string && !string.isBlank()) {
            return string;
        }
        return fallback;
    }

    private static String segment(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static String encodePath(String path) {
        return Arrays.stream(path.split("/"))
                .map(GitHubRepositoryClient::segment)
                .collect(Collectors.joining("/"));
    }

    public record GitHubRepository(
            String owner,
            String name,
            String fullName,
            String htmlUrl,
            String defaultBranch,
            boolean privateRepository
    ) {
    }

    public record GitHubTreeEntry(String path, String type, String sha, int size) {
    }

    public record GitHubFile(String path, byte[] content) {
    }
}
