package com.codecrew.app.client;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import io.jsonwebtoken.Jwts;
import lombok.extern.slf4j.Slf4j;

/**
 * GitHub App ("Connect Repo") access for private repositories.
 *
 * <p>Signs a short-lived app JWT with the private key, looks up the app's installation on a
 * repository, and exchanges it for an installation token (valid ~1 hour). Tokens and "not
 * installed" answers are cached per repository. When the app is not configured, every lookup
 * returns empty and callers fall back to public access.
 */
@Slf4j
@Component
public class GitHubAppAuth {

    private static final String API = "https://api.github.com";
    private static final Duration NOT_INSTALLED_TTL = Duration.ofMinutes(5);
    private static final Duration TOKEN_SAFETY_MARGIN = Duration.ofMinutes(5);

    private final String clientId;
    private final String slug;
    private final PrivateKey privateKey;
    private final String api;
    private final RestClient restClient;
    private final Map<String, CachedToken> tokens = new ConcurrentHashMap<>();

    @Autowired
    public GitHubAppAuth(
            @Value("${GITHUB_APP_CLIENT_ID:}") String clientId,
            @Value("${GITHUB_APP_SLUG:}") String slug,
            @Value("${GITHUB_APP_PRIVATE_KEY_PATH:}") String privateKeyPath
    ) {
        this(clientId, slug, loadKey(privateKeyPath), API);
    }

    GitHubAppAuth(String clientId, String slug, PrivateKey privateKey, String api) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.slug = slug == null ? "" : slug.trim();
        this.privateKey = privateKey;
        this.api = api;
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(8));
        requestFactory.setReadTimeout(Duration.ofSeconds(8));
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
        if (isConfigured()) {
            log.info("GitHub App configured: private repositories with the app installed can be linked.");
        }
    }

    public boolean isConfigured() {
        return !clientId.isBlank() && privateKey != null;
    }

    /** Where a Team Lead installs the app on their repositories, or empty when unknown. */
    public Optional<String> installUrl() {
        return slug.isBlank()
                ? Optional.empty()
                : Optional.of("https://github.com/apps/" + slug + "/installations/new");
    }

    /** An installation token that can read {@code owner/name}, if the app is installed there. */
    public Optional<String> installationToken(String owner, String name) {
        if (!isConfigured()) {
            return Optional.empty();
        }
        String key = (owner + "/" + name).toLowerCase();
        CachedToken cached = tokens.get(key);
        if (cached != null && Instant.now().isBefore(cached.validUntil())) {
            return Optional.ofNullable(cached.token());
        }

        CachedToken fresh = fetchToken(owner, name);
        tokens.put(key, fresh);
        return Optional.ofNullable(fresh.token());
    }

    private CachedToken fetchToken(String owner, String name) {
        String jwt = appJwt();
        try {
            Map<String, Object> installation = restClient.get()
                    .uri(api + "/repos/{owner}/{name}/installation", owner, name)
                    .headers(headers -> appHeaders(headers, jwt))
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
            Object id = installation == null ? null : installation.get("id");
            if (id == null) {
                return notInstalled();
            }

            Map<String, Object> token = restClient.post()
                    .uri(api + "/app/installations/{id}/access_tokens", id)
                    .headers(headers -> appHeaders(headers, jwt))
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {
                    });
            if (token == null || !(token.get("token") instanceof String value)) {
                return notInstalled();
            }
            Instant expiresAt = token.get("expires_at") instanceof String expires
                    ? Instant.parse(expires)
                    : Instant.now().plus(Duration.ofMinutes(55));
            return new CachedToken(value, expiresAt.minus(TOKEN_SAFETY_MARGIN));
        } catch (HttpClientErrorException.NotFound ex) {
            return notInstalled(); // the app is not installed on this repository
        } catch (RestClientException ex) {
            log.warn("GitHub App token lookup failed for {}/{}: {}", owner, name, ex.getMessage());
            return notInstalled();
        }
    }

    private String appJwt() {
        Instant now = Instant.now();
        return Jwts.builder()
                .issuer(clientId)
                .issuedAt(Date.from(now.minusSeconds(60)))
                .expiration(Date.from(now.plus(Duration.ofMinutes(9))))
                .signWith(privateKey, Jwts.SIG.RS256)
                .compact();
    }

    private static void appHeaders(HttpHeaders headers, String jwt) {
        headers.set(HttpHeaders.ACCEPT, "application/vnd.github+json");
        headers.set("X-GitHub-Api-Version", "2022-11-28");
        headers.setBearerAuth(jwt);
    }

    private static CachedToken notInstalled() {
        return new CachedToken(null, Instant.now().plus(NOT_INSTALLED_TTL));
    }

    private static PrivateKey loadKey(String path) {
        if (path == null || path.isBlank() || !Files.isReadable(Path.of(path))) {
            return null;
        }
        try {
            return parsePem(Files.readString(Path.of(path)));
        } catch (IOException | java.security.GeneralSecurityException | RuntimeException ex) {
            log.warn("Could not read the GitHub App private key at {}: {}", path, ex.getMessage());
            return null;
        }
    }

    /** Reads the PEM GitHub generates (PKCS#1 "RSA PRIVATE KEY") or a PKCS#8 "PRIVATE KEY". */
    static PrivateKey parsePem(String pem) throws java.security.GeneralSecurityException {
        boolean pkcs1 = pem.contains("BEGIN RSA PRIVATE KEY");
        String base64 = pem.replaceAll("-----[^-]+-----", "").replaceAll("\\s", "");
        byte[] der = Base64.getDecoder().decode(base64);
        byte[] pkcs8 = pkcs1 ? wrapPkcs1(der) : der;
        return KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(pkcs8));
    }

    /** Wraps a PKCS#1 RSA key in the PKCS#8 envelope Java's KeyFactory expects. */
    private static byte[] wrapPkcs1(byte[] pkcs1) {
        byte[] algorithm = {
                0x30, 0x0d, 0x06, 0x09, 0x2a, (byte) 0x86, 0x48, (byte) 0x86,
                (byte) 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00
        };
        byte[] version = {0x02, 0x01, 0x00};
        byte[] octet = concat(new byte[]{0x04}, derLength(pkcs1.length), pkcs1);
        byte[] body = concat(version, algorithm, octet);
        return concat(new byte[]{0x30}, derLength(body.length), body);
    }

    private static byte[] derLength(int length) {
        if (length < 0x80) {
            return new byte[]{(byte) length};
        }
        if (length < 0x100) {
            return new byte[]{(byte) 0x81, (byte) length};
        }
        if (length < 0x10000) {
            return new byte[]{(byte) 0x82, (byte) (length >> 8), (byte) length};
        }
        return new byte[]{(byte) 0x83, (byte) (length >> 16), (byte) (length >> 8), (byte) length};
    }

    private static byte[] concat(byte[]... parts) {
        int size = 0;
        for (byte[] part : parts) {
            size += part.length;
        }
        byte[] out = new byte[size];
        int offset = 0;
        for (byte[] part : parts) {
            System.arraycopy(part, 0, out, offset, part.length);
            offset += part.length;
        }
        return out;
    }

    private record CachedToken(String token, Instant validUntil) {
    }
}
