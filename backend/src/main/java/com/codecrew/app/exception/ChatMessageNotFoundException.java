package com.codecrew.app.exception;

import java.util.UUID;

public class ChatMessageNotFoundException extends RuntimeException {

    public ChatMessageNotFoundException(UUID workspaceId, UUID messageId) {
        super("Message " + messageId + " was not found in workspace " + workspaceId);
    }
}
