package com.codecrew.app.controller;

import com.codecrew.app.config.OpenApiConfig;
import com.codecrew.app.dto.crewAI.UserPromptRequest;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.CrewAiService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(path = "/api/v1/ai", produces = MediaType.TEXT_PLAIN_VALUE)
@RequiredArgsConstructor
@Tag(name = "Crew AI")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
public class CrewAiController {

    private final CrewAiService crewAiService;

    @Operation(summary = "Ask Crew AI about a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Plain-text answer"),
            @ApiResponse(responseCode = "400", description = "Invalid request"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "404", description = "Workspace not found or not a member")
    })
    @PostMapping(path = "/chat", consumes = MediaType.APPLICATION_JSON_VALUE)
    public String chat(
            @Valid @RequestBody UserPromptRequest promptRequest,
            @AuthenticationPrincipal User currentUser
    ) {
        return crewAiService.chat(
                promptRequest.workspaceId(),
                promptRequest.conversationId(),
                promptRequest.userPrompt(),
                currentUser
        );
    }
}
