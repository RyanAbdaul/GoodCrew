package com.codecrew.app.dto.chat.response;

import com.codecrew.app.dto.user.response.UserResponse;
import com.codecrew.app.entity.ChatMessage;

import java.time.Instant;
import java.util.UUID;

public record ChatMessageResponse(
        UUID messageId,
        UUID workspaceId,
        String message,
        Instant sentAt,
        Instant updatedAt,
        UserResponse sender
) {

    public static ChatMessageResponse from(ChatMessage message) {
        return new ChatMessageResponse(
                message.getId(),
                message.getWorkspace().getId(),
                message.getMessage(),
                message.getSentAt(),
                message.getUpdatedAt(),
                UserResponse.from(message.getSender())
        );
    }
}
