package com.codecrew.app.exception;

import java.util.UUID;

public class RemovalRequestResolvedException extends RuntimeException {

    public RemovalRequestResolvedException(UUID requestId) {
        super("Removal request " + requestId + " has already been resolved");
    }
}
