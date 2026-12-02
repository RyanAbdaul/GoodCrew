package com.codecrew.app.dto.crewAI;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/**
 * Request for the Crew AI chat. {@code workspaceId} authorizes the caller and tells the server
 * which repository context (if any) to attach.
 */
public record UserPromptRequest(

        @NotNull(message = "workspaceId must not be null")
        UUID workspaceId,

        @NotBlank(message = "conversationId must not be blank")
        @Size(max = 200, message = "conversationId must be at most 200 characters")
        String conversationId,

        @NotBlank(message = "userPrompt must not be blank")
        @Size(max = 8_000, message = "userPrompt must be at most 8000 characters")
        String userPrompt
) {
}
