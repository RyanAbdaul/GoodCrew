package com.codecrew.app.service.impl;

import com.codecrew.app.dto.chat.response.ChatEventResponse;
import com.codecrew.app.dto.chat.response.ChatEventType;
import com.codecrew.app.dto.chat.response.ChatMessageResponse;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.chat.request.SendMessageRequest;
import com.codecrew.app.dto.chat.request.UpdateMessageRequest;
import com.codecrew.app.entity.ChatMessage;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.exception.ChatMessageAccessDeniedException;
import com.codecrew.app.exception.ChatMessageNotFoundException;
import com.codecrew.app.exception.InvalidChatMessageException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.exception.WorkspaceNotFoundException;
import com.codecrew.app.repository.ChatRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.ChatService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ChatServiceImpl implements ChatService {

    static final int MAX_MESSAGE_LENGTH = 6000;
    static final int MAX_PAGE_SIZE = 100;
    static final String TOPIC_PREFIX = "/topic/workspaces/";
    static final String TOPIC_SUFFIX = "/chat";

    private final ChatRepository chatRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @Override
    @Transactional
    public ChatMessageResponse send(UUID workspaceId, User sender, SendMessageRequest request) {
        String message = normalizeMessage(request.message());

        Workspace workspace = requireWorkspace(workspaceId);
        requireMember(workspaceId, sender.getId());

        ChatMessage saved = chatRepository.saveAndFlush(
                ChatMessage.create(workspace, sender, message)
        );
        ChatMessageResponse response = ChatMessageResponse.from(saved);

        publishAfterCommit(workspaceId, ChatEventResponse.of(ChatEventType.CREATED, response));

        return response;
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ChatMessageResponse> list(
            UUID workspaceId,
            User currentUser,
            int page,
            int size
    ) {
        requireWorkspace(workspaceId);
        requireMember(workspaceId, currentUser.getId());

        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(
                safePage,
                safeSize,
                Sort.by(Sort.Direction.DESC, "sentAt").and(Sort.by(Sort.Direction.DESC, "id"))
        );

        Page<ChatMessage> messages = chatRepository.findByWorkspaceId(workspaceId, pageable);

        return PageResponse.from(messages.map(ChatMessageResponse::from));
    }

    @Override
    @Transactional
    public ChatMessageResponse update(
            UUID workspaceId,
            UUID messageId,
            User currentUser,
            UpdateMessageRequest request
    ) {
        String message = normalizeMessage(request.message());

        requireWorkspace(workspaceId);
        ChatMessage chatMessage = requireMessage(workspaceId, messageId);

        if (!chatMessage.getSender().getId().equals(currentUser.getId())) {
            throw new ChatMessageAccessDeniedException("Only the sender can edit this message");
        }

        chatMessage.setMessage(message);
        ChatMessage saved = chatRepository.saveAndFlush(chatMessage);
        ChatMessageResponse response = ChatMessageResponse.from(saved);

        publishAfterCommit(workspaceId, ChatEventResponse.of(ChatEventType.UPDATED, response));

        return response;
    }

    @Override
    @Transactional
    public void delete(UUID workspaceId, UUID messageId, User currentUser) {
        requireWorkspace(workspaceId);
        ChatMessage chatMessage = requireMessage(workspaceId, messageId);

        if (!canDelete(workspaceId, chatMessage, currentUser)) {
            throw new ChatMessageAccessDeniedException(
                    "Only the sender or a team lead can delete this message"
            );
        }

        ChatMessageResponse response = ChatMessageResponse.from(chatMessage);

        chatRepository.delete(chatMessage);
        chatRepository.flush();

        publishAfterCommit(workspaceId, ChatEventResponse.of(ChatEventType.DELETED, response));
    }

    private boolean canDelete(UUID workspaceId, ChatMessage chatMessage, User currentUser) {
        if (chatMessage.getSender().getId().equals(currentUser.getId())) {
            return true;
        }

        return workspaceMemberRepository
                .findByIdWorkspaceIdAndIdUserId(workspaceId, currentUser.getId())
                .map(member -> member.getRole() == WorkspaceRole.TEAM_LEAD)
                .orElse(false);
    }

    private Workspace requireWorkspace(UUID workspaceId) {
        return workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new WorkspaceNotFoundException(workspaceId));
    }

    private void requireMember(UUID workspaceId, UUID userId) {
        if (!workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, userId)) {
            throw new WorkspaceAccessDeniedException("You are not a member of this workspace");
        }
    }

    private ChatMessage requireMessage(UUID workspaceId, UUID messageId) {
        return chatRepository.findByIdAndWorkspaceId(messageId, workspaceId)
                .orElseThrow(() -> new ChatMessageNotFoundException(workspaceId, messageId));
    }

    private String normalizeMessage(String message) {
        String trimmed = message == null ? "" : message.trim();

        if (trimmed.isEmpty()) {
            throw new InvalidChatMessageException("Message must not be blank");
        }
        if (trimmed.length() > MAX_MESSAGE_LENGTH) {
            throw new InvalidChatMessageException(
                    "Message must be at most " + MAX_MESSAGE_LENGTH + " characters"
            );
        }

        return trimmed;
    }


    // VERY IMPORTANT FUNCTION FOR YOUR WEBSOCKET
    private void publishAfterCommit(UUID workspaceId, ChatEventResponse event) {
        String destination = TOPIC_PREFIX + workspaceId + TOPIC_SUFFIX;

        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            messagingTemplate.convertAndSend(destination, event);
            return;
        }

        // Deliver only once the message is really committed, so a rollback never
        // produces a broadcast that readers cannot find in the database.
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                messagingTemplate.convertAndSend(destination, event);
            }
        });
    }
}
