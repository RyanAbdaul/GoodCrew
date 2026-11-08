package com.codecrew.app.dto.chat.response;

/**
 * Envelope for every message published on {@code /topic/workspaces/{workspaceId}/chat}.
 *
 * <p>One subscription handles creates, edits and deletes. A {@code DELETED} event still
 * carries the last known message so clients can remove it by {@code messageId}.
 */
public record ChatEventResponse(
        ChatEventType type,
        ChatMessageResponse message
) {

    public static ChatEventResponse of(ChatEventType type, ChatMessageResponse message) {
        return new ChatEventResponse(type, message);
    }
}
