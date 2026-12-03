package com.codecrew.app.client;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.interfaces.RSAPublicKey;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import io.jsonwebtoken.Jwts;

class GitHubAppAuthTest {

    private KeyPair keys;
    private HttpServer server;
    private final AtomicInteger tokenRequests = new AtomicInteger();
    private volatile String jwtIssuer;

    @BeforeEach
    void setUp() throws Exception {
        KeyPairGenerator generator = KeyPairGenerator.getInstance("RSA");
        generator.initialize(2048);
        keys = generator.generateKeyPair();

        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/repos/owner/private-repo/installation", exchange -> {
            jwtIssuer = issuerOf(exchange);
            reply(exchange, 200, "{\"id\":42}");
        });
        server.createContext("/repos/owner/public-repo/installation",
                exchange -> reply(exchange, 404, "{\"message\":\"Not Found\"}"));
        server.createContext("/app/installations/42/access_tokens", exchange -> {
            tokenRequests.incrementAndGet();
            reply(exchange, 201, "{\"token\":\"ghs_test\",\"expires_at\":\""
                    + Instant.now().plusSeconds(3600) + "\"}");
        });
        server.start();
    }

    @AfterEach
    void tearDown() {
        server.stop(0);
    }

    private GitHubAppAuth auth(PrivateKey key) {
        return new GitHubAppAuth("Iv23test", "connect-repo", key,
                "http://127.0.0.1:" + server.getAddress().getPort());
    }

    @Test
    void returnsACachedInstallationTokenForAnInstalledRepository() {
        // Arrange
        GitHubAppAuth auth = auth(keys.getPrivate());

        // Act
        Optional<String> first = auth.installationToken("owner", "private-repo");
        Optional<String> second = auth.installationToken("owner", "private-repo");

        // Assert
        assertEquals(Optional.of("ghs_test"), first);
        assertEquals(first, second);
        assertEquals(1, tokenRequests.get(), "the token is reused until it nears expiry");
        assertEquals("Iv23test", jwtIssuer, "the app JWT is signed with our key and issued by the client id");
    }

    @Test
    void returnsEmptyWhenTheAppIsNotInstalled() {
        assertEquals(Optional.empty(), auth(keys.getPrivate()).installationToken("owner", "public-repo"));
    }

    @Test
    void staysOffWithoutAPrivateKey() {
        // Arrange
        GitHubAppAuth auth = auth(null);

        // Act + Assert
        assertFalse(auth.isConfigured());
        assertEquals(Optional.empty(), auth.installationToken("owner", "private-repo"));
    }

    @Test
    void buildsTheInstallUrlFromTheSlug() {
        assertEquals(Optional.of("https://github.com/apps/connect-repo/installations/new"),
                auth(keys.getPrivate()).installUrl());
    }

    @Test
    void readsGitHubsPkcs1KeyAndPkcs8Keys() throws Exception {
        // Arrange: GitHub hands out PKCS#1 ("RSA PRIVATE KEY"); for 2048-bit keys the PKCS#8
        // encoding is a 26-byte header followed by the PKCS#1 key.
        byte[] pkcs8 = keys.getPrivate().getEncoded();
        byte[] pkcs1 = Arrays.copyOfRange(pkcs8, 26, pkcs8.length);

        // Act
        PrivateKey fromPkcs1 = GitHubAppAuth.parsePem(pem("RSA PRIVATE KEY", pkcs1));
        PrivateKey fromPkcs8 = GitHubAppAuth.parsePem(pem("PRIVATE KEY", pkcs8));

        // Assert
        assertTrue(Arrays.equals(pkcs8, fromPkcs1.getEncoded()));
        assertTrue(Arrays.equals(pkcs8, fromPkcs8.getEncoded()));
    }

    private String issuerOf(HttpExchange exchange) {
        String jwt = exchange.getRequestHeaders().getFirst("Authorization").substring("Bearer ".length());
        return Jwts.parser()
                .verifyWith((RSAPublicKey) keys.getPublic())
                .build()
                .parseSignedClaims(jwt)
                .getPayload()
                .getIssuer();
    }

    private static String pem(String type, byte[] der) {
        return "-----BEGIN " + type + "-----\n"
                + Base64.getMimeEncoder(64, "\n".getBytes(StandardCharsets.US_ASCII)).encodeToString(der)
                + "\n-----END " + type + "-----\n";
    }

    private static void reply(HttpExchange exchange, int status, String body) throws java.io.IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
        exchange.close();
    }
}
