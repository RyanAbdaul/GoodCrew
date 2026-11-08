package com.codecrew.app.exception;

import java.util.UUID;

public class WorkspaceMemberAlreadyExistsException extends RuntimeException {

    public WorkspaceMemberAlreadyExistsException(UUID userId) {
        super("User " + userId + " is already a member of this workspace");
    }
}
