package com.codecrew.app.controller;

import com.codecrew.app.config.OpenApiConfig;
import com.codecrew.app.dto.chat.response.ChatMessageResponse;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.chat.request.UpdateMessageRequest;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.ChatService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping(
        path = "/api/v1/workspaces/{workspaceId}/messages",
        produces = MediaType.APPLICATION_JSON_VALUE
)
@RequiredArgsConstructor
@Tag(name = "Chat")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
public class ChatController {

    private final ChatService chatService;

    @Operation(summary = "List a workspace's messages, newest first")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Page of messages"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a workspace member"),
            @ApiResponse(responseCode = "404", description = "Workspace not found")
    })
    @GetMapping
    public PageResponse<ChatMessageResponse> list(
            @PathVariable UUID workspaceId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size,
            @AuthenticationPrincipal User currentUser
    ) {
        return chatService.list(workspaceId, currentUser, page, size);
    }

    @Operation(summary = "Edit one of your own messages")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Message updated"),
            @ApiResponse(responseCode = "400", description = "Invalid message"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not the sender"),
            @ApiResponse(responseCode = "404", description = "Workspace or message not found")
    })
    @PatchMapping(path = "/{messageId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ChatMessageResponse update(
            @PathVariable UUID workspaceId,
            @PathVariable UUID messageId,
            @Valid @RequestBody UpdateMessageRequest request,
            @AuthenticationPrincipal User currentUser
    ) {
        return chatService.update(workspaceId, messageId, currentUser, request);
    }

    @Operation(summary = "Delete a message (sender or team lead)")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Message deleted"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is neither the sender nor a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace or message not found")
    })
    @DeleteMapping("/{messageId}")
    public ResponseEntity<Void> delete(
            @PathVariable UUID workspaceId,
            @PathVariable UUID messageId,
            @AuthenticationPrincipal User currentUser
    ) {
        chatService.delete(workspaceId, messageId, currentUser);
        return ResponseEntity.noContent().build();
    }
}
