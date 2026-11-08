package com.codecrew.app.controller;

import com.codecrew.app.config.OpenApiConfig;
import com.codecrew.app.dto.removal.response.WorkspaceRemovalRequestResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.WorkspaceRemovalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping(path = "/api/v1/workspaces/{workspaceId}", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
@Tag(name = "Workspace removals")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
public class WorkspaceRemovalController {

    private final WorkspaceRemovalService workspaceRemovalService;

    @Operation(summary = "Request removal of a workspace member")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Removal request created"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace or member not found"),
            @ApiResponse(responseCode = "409", description = "Target is a team lead or a request already exists")
    })
    @PostMapping("/members/{userId}/removal-requests")
    public ResponseEntity<WorkspaceRemovalRequestResponse> requestRemoval(
            @PathVariable UUID workspaceId,
            @PathVariable UUID userId,
            @AuthenticationPrincipal User currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(workspaceRemovalService.requestRemoval(workspaceId, userId, currentUser));
    }

    @Operation(summary = "List member removal requests")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Removal requests"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace not found")
    })
    @GetMapping("/removal-requests")
    public List<WorkspaceRemovalRequestResponse> listRequests(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceRemovalService.listRequests(workspaceId, currentUser);
    }

    @Operation(summary = "Approve a removal request")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Approval recorded"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace or request not found"),
            @ApiResponse(responseCode = "409", description = "Request resolved or already voted on")
    })
    @PostMapping("/removal-requests/{requestId}/approve")
    public WorkspaceRemovalRequestResponse approve(
            @PathVariable UUID workspaceId,
            @PathVariable UUID requestId,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceRemovalService.approve(workspaceId, requestId, currentUser);
    }

    @Operation(summary = "Reject a removal request")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Rejection recorded"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace or request not found"),
            @ApiResponse(responseCode = "409", description = "Request resolved or already voted on")
    })
    @PostMapping("/removal-requests/{requestId}/reject")
    public WorkspaceRemovalRequestResponse reject(
            @PathVariable UUID workspaceId,
            @PathVariable UUID requestId,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceRemovalService.reject(workspaceId, requestId, currentUser);
    }
}
