package com.codecrew.app.exception;

import java.util.UUID;

public class WorkspaceMemberNotFoundException extends RuntimeException {

    public WorkspaceMemberNotFoundException(UUID workspaceId, UUID userId) {
        super("User " + userId + " is not a member of workspace " + workspaceId);
    }
}
