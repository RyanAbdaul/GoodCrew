package com.codecrew.app.exception;

import java.util.UUID;

public class DuplicateRemovalRequestException extends RuntimeException {

    public DuplicateRemovalRequestException(UUID userId) {
        super("A pending removal request already exists for user " + userId);
    }
}
