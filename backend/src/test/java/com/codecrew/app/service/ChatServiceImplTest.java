package com.codecrew.app.service;

import com.codecrew.app.dto.chat.response.ChatEventResponse;
import com.codecrew.app.dto.chat.response.ChatEventType;
import com.codecrew.app.dto.chat.response.ChatMessageResponse;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.chat.request.SendMessageRequest;
import com.codecrew.app.dto.chat.request.UpdateMessageRequest;
import com.codecrew.app.entity.ChatMessage;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.exception.ChatMessageAccessDeniedException;
import com.codecrew.app.exception.ChatMessageNotFoundException;
import com.codecrew.app.exception.InvalidChatMessageException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.exception.WorkspaceNotFoundException;
import com.codecrew.app.repository.ChatRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.impl.ChatServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ChatServiceImplTest {

    @Mock
    private ChatRepository chatRepository;

    @Mock
    private WorkspaceRepository workspaceRepository;

    @Mock
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Mock
    private SimpMessagingTemplate messagingTemplate;

    @InjectMocks
    private ChatServiceImpl chatService;

    @Test
    void savesAndBroadcastsCreatedEventWhenSenderIsMember() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        Instant sentAt = Instant.parse("2026-10-31T10:00:00Z");
        User sender = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, sender.getId()))
                .thenReturn(true);
        when(chatRepository.saveAndFlush(any(ChatMessage.class))).thenAnswer(invocation -> {
            ChatMessage message = invocation.getArgument(0);
            message.setId(messageId);
            message.setSentAt(sentAt);
            message.setUpdatedAt(sentAt);
            return message;
        });

        // Act
        ChatMessageResponse response = chatService.send(
                workspaceId,
                sender,
                new SendMessageRequest("hello crew")
        );

        // Assert
        assertEquals(messageId, response.messageId());
        assertEquals(workspaceId, response.workspaceId());
        assertEquals("hello crew", response.message());
        assertEquals(sentAt, response.sentAt());
        assertEquals(sender.getId(), response.sender().id());

        ChatEventResponse event = captureEvent(workspaceId);
        assertEquals(ChatEventType.CREATED, event.type());
        assertEquals(messageId, event.message().messageId());
    }

    @Test
    void trimsMessageBeforeSaving() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User sender = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, sender.getId()))
                .thenReturn(true);
        when(chatRepository.saveAndFlush(any(ChatMessage.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        ArgumentCaptor<ChatMessage> captured = ArgumentCaptor.forClass(ChatMessage.class);

        // Act
        chatService.send(workspaceId, sender, new SendMessageRequest("  hello crew  "));

        // Assert
        verify(chatRepository).saveAndFlush(captured.capture());
        assertEquals("hello crew", captured.getValue().getMessage());
    }

    @Test
    void rejectsBlankMessageWithoutTouchingTheDatabase() {
        // Arrange
        User sender = saveableUser();
        SendMessageRequest request = new SendMessageRequest("   ");

        // Act
        InvalidChatMessageException exception = assertThrows(
                InvalidChatMessageException.class,
                () -> chatService.send(UUID.randomUUID(), sender, request)
        );

        // Assert
        assertEquals("Message must not be blank", exception.getMessage());
        verifyNoInteractions(chatRepository, workspaceRepository, workspaceMemberRepository, messagingTemplate);
    }

    @Test
    void rejectsMessageLongerThanSixThousandCharacters() {
        // Arrange
        User sender = saveableUser();
        SendMessageRequest request = new SendMessageRequest("x".repeat(6001));

        // Act
        InvalidChatMessageException exception = assertThrows(
                InvalidChatMessageException.class,
                () -> chatService.send(UUID.randomUUID(), sender, request)
        );

        // Assert
        assertEquals("Message must be at most 6000 characters", exception.getMessage());
        verifyNoInteractions(chatRepository, workspaceRepository, workspaceMemberRepository, messagingTemplate);
    }

    @Test
    void throwsNotFoundWhenSendingToAnUnknownWorkspace() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User sender = saveableUser();

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.empty());

        // Act
        WorkspaceNotFoundException exception = assertThrows(
                WorkspaceNotFoundException.class,
                () -> chatService.send(workspaceId, sender, new SendMessageRequest("hello crew"))
        );

        // Assert
        assertNotNull(exception.getMessage());
        verify(chatRepository, never()).saveAndFlush(any(ChatMessage.class));
        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void deniesMessageWhenSenderIsNotAMember() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User sender = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, sender.getId()))
                .thenReturn(false);

        // Act
        WorkspaceAccessDeniedException exception = assertThrows(
                WorkspaceAccessDeniedException.class,
                () -> chatService.send(workspaceId, sender, new SendMessageRequest("hello crew"))
        );

        // Assert
        assertEquals("You are not a member of this workspace", exception.getMessage());
        verify(chatRepository, never()).saveAndFlush(any(ChatMessage.class));
        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void broadcastsNothingWhenSavingFails() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User sender = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, sender.getId()))
                .thenReturn(true);
        when(chatRepository.saveAndFlush(any(ChatMessage.class)))
                .thenThrow(new DataIntegrityViolationException("message rejected"));

        // Act
        DataIntegrityViolationException exception = assertThrows(
                DataIntegrityViolationException.class,
                () -> chatService.send(workspaceId, sender, new SendMessageRequest("hello crew"))
        );

        // Assert
        assertEquals("message rejected", exception.getMessage());
        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void listsWorkspaceMessagesNewestFirstForMembers() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User reader = saveableUser();
        Workspace workspace = workspace(workspaceId, reader);
        ChatMessage message = message(UUID.randomUUID(), workspace, reader, "hello crew");

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, reader.getId()))
                .thenReturn(true);
        when(chatRepository.findByWorkspaceId(eq(workspaceId), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(message), PageRequest.of(0, 50), 1));

        // Act
        PageResponse<ChatMessageResponse> response = chatService.list(workspaceId, reader, 0, 50);

        // Assert
        assertEquals(1, response.content().size());
        assertEquals("hello crew", response.content().getFirst().message());
        assertEquals(1, response.totalElements());
        assertEquals(0, response.page());
        assertEquals(50, response.size());
    }

    @Test
    void clampsPageAndSizeWhenListing() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User reader = saveableUser();
        Workspace workspace = workspace(workspaceId, reader);
        ArgumentCaptor<Pageable> captured = ArgumentCaptor.forClass(Pageable.class);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, reader.getId()))
                .thenReturn(true);
        when(chatRepository.findByWorkspaceId(eq(workspaceId), captured.capture()))
                .thenReturn(Page.empty());

        // Act
        chatService.list(workspaceId, reader, -3, 500);

        // Assert
        assertEquals(0, captured.getValue().getPageNumber());
        assertEquals(100, captured.getValue().getPageSize());
        assertEquals(
                Sort.by(Sort.Direction.DESC, "sentAt").and(Sort.by(Sort.Direction.DESC, "id")),
                captured.getValue().getSort()
        );
    }

    @Test
    void deniesHistoryWhenUserIsNotAMember() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User reader = saveableUser();
        Workspace workspace = workspace(workspaceId, reader);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, reader.getId()))
                .thenReturn(false);

        // Act
        WorkspaceAccessDeniedException exception = assertThrows(
                WorkspaceAccessDeniedException.class,
                () -> chatService.list(workspaceId, reader, 0, 50)
        );

        // Assert
        assertEquals("You are not a member of this workspace", exception.getMessage());
        verify(chatRepository, never()).findByWorkspaceId(any(), any());
    }

    @Test
    void throwsNotFoundWhenListingAnUnknownWorkspace() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User reader = saveableUser();

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.empty());

        // Act
        WorkspaceNotFoundException exception = assertThrows(
                WorkspaceNotFoundException.class,
                () -> chatService.list(workspaceId, reader, 0, 50)
        );

        // Assert
        assertNotNull(exception.getMessage());
        verify(chatRepository, never()).findByWorkspaceId(any(), any());
    }

    @Test
    void updatesOwnMessageAndBroadcastsUpdatedEvent() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        User sender = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);
        ChatMessage existing = message(messageId, workspace, sender, "hello crew");

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(chatRepository.findByIdAndWorkspaceId(messageId, workspaceId))
                .thenReturn(Optional.of(existing));
        when(chatRepository.saveAndFlush(existing)).thenReturn(existing);

        // Act
        ChatMessageResponse response = chatService.update(
                workspaceId,
                messageId,
                sender,
                new UpdateMessageRequest("  edited text  ")
        );

        // Assert
        assertEquals("edited text", response.message());
        assertEquals(messageId, response.messageId());

        ChatEventResponse event = captureEvent(workspaceId);
        assertEquals(ChatEventType.UPDATED, event.type());
        assertEquals(messageId, event.message().messageId());
    }

    @Test
    void deniesEditWhenUserIsNotTheSender() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        User sender = saveableUser();
        User intruder = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);
        ChatMessage existing = message(messageId, workspace, sender, "hello crew");

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(chatRepository.findByIdAndWorkspaceId(messageId, workspaceId))
                .thenReturn(Optional.of(existing));

        // Act
        ChatMessageAccessDeniedException exception = assertThrows(
                ChatMessageAccessDeniedException.class,
                () -> chatService.update(workspaceId, messageId, intruder, new UpdateMessageRequest("hijacked"))
        );

        // Assert
        assertEquals("Only the sender can edit this message", exception.getMessage());
        verify(chatRepository, never()).saveAndFlush(any(ChatMessage.class));
        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void throwsNotFoundWhenEditingAMissingMessage() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        User sender = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(chatRepository.findByIdAndWorkspaceId(messageId, workspaceId))
                .thenReturn(Optional.empty());

        // Act
        ChatMessageNotFoundException exception = assertThrows(
                ChatMessageNotFoundException.class,
                () -> chatService.update(workspaceId, messageId, sender, new UpdateMessageRequest("edited"))
        );

        // Assert
        assertNotNull(exception.getMessage());
        verify(chatRepository, never()).saveAndFlush(any(ChatMessage.class));
    }

    @Test
    void rejectsBlankEditWithoutSaving() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        User sender = saveableUser();

        // Act
        InvalidChatMessageException exception = assertThrows(
                InvalidChatMessageException.class,
                () -> chatService.update(workspaceId, messageId, sender, new UpdateMessageRequest(" "))
        );

        // Assert
        assertEquals("Message must not be blank", exception.getMessage());
        verifyNoInteractions(chatRepository, workspaceRepository, workspaceMemberRepository, messagingTemplate);
    }

    @Test
    void deletesOwnMessageAndBroadcastsDeletedEvent() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        User sender = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);
        ChatMessage existing = message(messageId, workspace, sender, "hello crew");

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(chatRepository.findByIdAndWorkspaceId(messageId, workspaceId))
                .thenReturn(Optional.of(existing));

        // Act
        chatService.delete(workspaceId, messageId, sender);

        // Assert
        verify(chatRepository).delete(existing);
        verify(chatRepository).flush();

        ChatEventResponse event = captureEvent(workspaceId);
        assertEquals(ChatEventType.DELETED, event.type());
        assertEquals(messageId, event.message().messageId());
    }

    @Test
    void allowsTeamLeadToDeleteAnotherMembersMessage() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        User sender = saveableUser();
        User lead = saveableUser();
        Workspace workspace = workspace(workspaceId, lead);
        ChatMessage existing = message(messageId, workspace, sender, "hello crew");
        WorkspaceMember membership = WorkspaceMember.create(workspace, lead, WorkspaceRole.TEAM_LEAD);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(chatRepository.findByIdAndWorkspaceId(messageId, workspaceId))
                .thenReturn(Optional.of(existing));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspaceId, lead.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        chatService.delete(workspaceId, messageId, lead);

        // Assert
        verify(chatRepository).delete(existing);
        assertEquals(ChatEventType.DELETED, captureEvent(workspaceId).type());
    }

    @Test
    void deniesDeleteForRegularMembers() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        User sender = saveableUser();
        User member = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);
        ChatMessage existing = message(messageId, workspace, sender, "hello crew");
        WorkspaceMember membership = WorkspaceMember.create(
                workspace,
                member,
                WorkspaceRole.BACKEND_DEVELOPER
        );

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(chatRepository.findByIdAndWorkspaceId(messageId, workspaceId))
                .thenReturn(Optional.of(existing));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspaceId, member.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        ChatMessageAccessDeniedException exception = assertThrows(
                ChatMessageAccessDeniedException.class,
                () -> chatService.delete(workspaceId, messageId, member)
        );

        // Assert
        assertEquals(
                "Only the sender or a team lead can delete this message",
                exception.getMessage()
        );
        verify(chatRepository, never()).delete(any(ChatMessage.class));
        verifyNoInteractions(messagingTemplate);
    }

    @Test
    void throwsNotFoundWhenDeletingAMissingMessage() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        UUID messageId = UUID.randomUUID();
        User sender = saveableUser();
        Workspace workspace = workspace(workspaceId, sender);

        when(workspaceRepository.findById(workspaceId)).thenReturn(Optional.of(workspace));
        when(chatRepository.findByIdAndWorkspaceId(messageId, workspaceId))
                .thenReturn(Optional.empty());

        // Act
        ChatMessageNotFoundException exception = assertThrows(
                ChatMessageNotFoundException.class,
                () -> chatService.delete(workspaceId, messageId, sender)
        );

        // Assert
        assertNotNull(exception.getMessage());
        verify(chatRepository, never()).delete(any(ChatMessage.class));
        verifyNoInteractions(messagingTemplate);
    }

    private ChatEventResponse captureEvent(UUID workspaceId) {
        ArgumentCaptor<ChatEventResponse> captured = ArgumentCaptor.forClass(ChatEventResponse.class);
        verify(messagingTemplate).convertAndSend(
                eq("/topic/workspaces/" + workspaceId + "/chat"),
                captured.capture()
        );
        return captured.getValue();
    }

    private User saveableUser() {
        User user = User.create(
                "Ada Lovelace",
                "ada-" + UUID.randomUUID() + "@example.com",
                "password-hash"
        );
        user.setId(UUID.randomUUID());
        return user;
    }

    private Workspace workspace(UUID workspaceId, User owner) {
        Workspace workspace = Workspace.create("Alpha", "A shared project workspace", null, owner);
        workspace.setId(workspaceId);
        return workspace;
    }

    private ChatMessage message(
            UUID messageId,
            Workspace workspace,
            User sender,
            String text
    ) {
        ChatMessage message = ChatMessage.create(workspace, sender, text);
        message.setId(messageId);
        message.setSentAt(Instant.parse("2026-10-31T10:00:00Z"));
        message.setUpdatedAt(Instant.parse("2026-10-31T10:00:00Z"));
        return message;
    }
}
