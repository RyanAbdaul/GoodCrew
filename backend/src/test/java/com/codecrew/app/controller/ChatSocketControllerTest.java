package com.codecrew.app.controller;

import com.codecrew.app.dto.chat.request.SendMessageRequest;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.ChatService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.security.Principal;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

@ExtendWith(MockitoExtension.class)
class ChatSocketControllerTest {

    @Mock
    private ChatService chatService;

    @InjectMocks
    private ChatSocketController controller;

    @Test
    void delegatesMessageWithWorkspaceAndAuthenticatedUser() {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        User sender = User.create("Ada Lovelace", "ada@example.com", "password-hash");
        SendMessageRequest request = new SendMessageRequest("hello crew");
        Principal principal = new UsernamePasswordAuthenticationToken(sender, null, sender.getAuthorities());

        // Act
        controller.sendMessage(workspaceId, request, principal);

        // Assert
        verify(chatService).send(workspaceId, sender, request);
    }

    @Test
    void rejectsMessageWhenThereIsNoAuthenticatedUser() {
        // Arrange
        SendMessageRequest request = new SendMessageRequest("hello crew");

        // Act
        AccessDeniedException exception = assertThrows(
                AccessDeniedException.class,
                () -> controller.sendMessage(UUID.randomUUID(), request, null)
        );

        // Assert
        assertEquals("Authentication required", exception.getMessage());
        verifyNoInteractions(chatService);
    }
}
