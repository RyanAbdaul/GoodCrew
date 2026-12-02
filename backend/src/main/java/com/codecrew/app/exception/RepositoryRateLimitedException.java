package com.codecrew.app.exception;

public class RepositoryRateLimitedException extends RuntimeException {

    public RepositoryRateLimitedException() {
        super("GitHub rate limit reached. Wait a few minutes, then try again, "
                + "or set GITHUB_TOKEN on the server for a higher limit.");
    }
}
