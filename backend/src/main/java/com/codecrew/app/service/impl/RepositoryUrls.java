package com.codecrew.app.service.impl;

import com.codecrew.app.exception.InvalidRepositoryUrlException;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Parses the repository URLs users paste into {@code owner/name}. Only GitHub is supported today;
 * the parsed shape stays provider-agnostic so other hosts can be added later.
 */
public final class RepositoryUrls {

    private static final Pattern SEGMENT = Pattern.compile("[A-Za-z0-9._-]{1,100}");
    private static final String GITHUB_HOST = "github.com";

    private RepositoryUrls() {
    }

    public static Parsed parse(String rawUrl) {
        String value = rawUrl == null ? "" : rawUrl.trim();

        if (value.isEmpty()) {
            throw new InvalidRepositoryUrlException("Paste a GitHub repository URL");
        }

        URI uri = toUri(value);
        String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);

        if (!GITHUB_HOST.equals(host) && !("www." + GITHUB_HOST).equals(host)) {
            throw new InvalidRepositoryUrlException(
                    "Only github.com repositories are supported right now");
        }
        if (uri.getUserInfo() != null) {
            throw new InvalidRepositoryUrlException("The repository URL must not contain credentials");
        }

        String[] segments = uri.getPath().replaceAll("^/+", "").split("/");
        if (segments.length < 2 || !SEGMENT.matcher(segments[0]).matches()) {
            throw new InvalidRepositoryUrlException(
                    "Use the full repository URL, for example https://github.com/owner/name");
        }

        String owner = segments[0];
        String name = segments[1].toLowerCase(Locale.ROOT).endsWith(".git")
                ? segments[1].substring(0, segments[1].length() - 4)
                : segments[1];

        if (!SEGMENT.matcher(name).matches() || name.length() < 1) {
            throw new InvalidRepositoryUrlException("The repository name in that URL is not valid");
        }

        return new Parsed(owner, name, "https://" + GITHUB_HOST + "/" + owner + "/" + name);
    }

    private static URI toUri(String value) {
        try {
            URI uri = new URI(value);
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);

            if (!"http".equals(scheme) && !"https".equals(scheme)) {
                throw new InvalidRepositoryUrlException(
                        "The repository URL must start with https://");
            }
            return uri;
        } catch (URISyntaxException ex) {
            throw new InvalidRepositoryUrlException("That is not a valid repository URL");
        }
    }

    public record Parsed(String owner, String name, String htmlUrl) {
    }
}
