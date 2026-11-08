package com.codecrew.app.controller;

import com.codecrew.app.dto.chat.request.SendMessageRequest;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.ChatService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.UUID;

/**
 * STOMP entry point for chat.
 *
 * <p>{@code StompAuthenticationInterceptor} authenticates the CONNECT frame and stores the
 * user as the session principal, which is what this handler reads. The service persists the
 * message and broadcasts a {@code CREATED} event after commit, so this method returns
 * {@code void} and must not use {@code @SendTo} (that would publish twice).
 */
@Controller
@RequiredArgsConstructor
public class ChatSocketController {

    private final ChatService chatService;

    @MessageMapping("/workspaces/{workspaceId}/chat")
    public void sendMessage(
            @DestinationVariable UUID workspaceId,
            @Valid @Payload SendMessageRequest request,
            Principal principal
    ) {
        chatService.send(workspaceId, requireUser(principal), request);
    }

    private User requireUser(Principal principal) {
        if (principal instanceof Authentication authentication
                && authentication.getPrincipal() instanceof User user) {
            return user;
        }

        throw new AccessDeniedException("Authentication required");
    }
}
