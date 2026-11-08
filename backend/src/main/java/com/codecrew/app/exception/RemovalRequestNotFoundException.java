package com.codecrew.app.exception;

import java.util.UUID;

public class RemovalRequestNotFoundException extends RuntimeException {

    public RemovalRequestNotFoundException(UUID requestId) {
        super("Removal request " + requestId + " was not found");
    }
}
