package com.codecrew.app.service;

import com.codecrew.app.dto.chat.response.ChatMessageResponse;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.chat.request.SendMessageRequest;
import com.codecrew.app.dto.chat.request.UpdateMessageRequest;
import com.codecrew.app.entity.User;

import java.util.UUID;

public interface ChatService {

    ChatMessageResponse send(UUID workspaceId, User sender, SendMessageRequest request);

    PageResponse<ChatMessageResponse> list(UUID workspaceId, User currentUser, int page, int size);

    ChatMessageResponse update(UUID workspaceId, UUID messageId, User currentUser, UpdateMessageRequest request);

    void delete(UUID workspaceId, UUID messageId, User currentUser);
}
