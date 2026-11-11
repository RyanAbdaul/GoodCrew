package com.codecrew.app.controller;

import com.codecrew.app.config.OpenApiConfig;
import com.codecrew.app.dto.workspacemember.request.AddMemberRequest;
import com.codecrew.app.dto.workspace.request.CreateWorkspaceRequest;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.workspacemember.request.UpdateMemberRoleRequest;
import com.codecrew.app.dto.workspace.request.UpdateWorkspaceRequest;
import com.codecrew.app.dto.workspace.request.TransferOwnershipRequest;
import com.codecrew.app.dto.workspacemember.response.WorkspaceMemberResponse;
import com.codecrew.app.dto.workspace.response.WorkspaceResponse;
import com.codecrew.app.dto.workspace.response.WorkspaceSummaryResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.WorkspaceStatus;
import com.codecrew.app.service.WorkspaceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping(path = "/api/v1/workspaces", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
@Tag(name = "Workspaces")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
public class WorkspaceController {

    private final WorkspaceService workspaceService;

    @Operation(summary = "Create a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Workspace created, creator added as team lead"),
            @ApiResponse(responseCode = "400", description = "Invalid request"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token")
    })
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<WorkspaceResponse> create(
            @Valid @RequestBody CreateWorkspaceRequest request,
            @AuthenticationPrincipal User currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(workspaceService.create(request, currentUser));
    }

    @Operation(summary = "List workspaces the current user belongs to")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Page of workspaces"),
            @ApiResponse(responseCode = "400", description = "Invalid query parameter"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token")
    })
    @GetMapping
    public PageResponse<WorkspaceSummaryResponse> list(
            @RequestParam(required = false) WorkspaceStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceService.list(currentUser.getId(), status, page, size);
    }

    @Operation(summary = "Explore workspaces")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Workspaces returned"),
            @ApiResponse(responseCode = "400", description = "Invalid status"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token")
    })
    @GetMapping("/explore")
    public List<WorkspaceSummaryResponse> explore(
            @RequestParam(required = false) WorkspaceStatus status
    ) {
        return workspaceService.explore(status);
    }

    @Operation(summary = "Get a workspace with its members")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Workspace detail"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "404", description = "Workspace not found or not a member")
    })
    @GetMapping("/{workspaceId}")
    public WorkspaceResponse get(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceService.get(workspaceId, currentUser);
    }

    @Operation(summary = "Update a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Workspace updated"),
            @ApiResponse(responseCode = "400", description = "Invalid request"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace not found or not a member")
    })
    @PatchMapping(path = "/{workspaceId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public WorkspaceResponse update(
            @PathVariable UUID workspaceId,
            @Valid @RequestBody UpdateWorkspaceRequest request,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceService.update(workspaceId, request, currentUser);
    }

    @Operation(summary = "Delete a workspace and its members")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Workspace deleted"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace not found or not a member")
    })
    @DeleteMapping("/{workspaceId}")
    public ResponseEntity<Void> delete(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal User currentUser
    ) {
        workspaceService.delete(workspaceId, currentUser);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Transfer workspace ownership")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Ownership transferred"),
            @ApiResponse(responseCode = "400", description = "Invalid request"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not the workspace owner"),
            @ApiResponse(responseCode = "404", description = "Workspace or target member not found"),
            @ApiResponse(responseCode = "409", description = "Target is not eligible for ownership")
    })
    @PutMapping(path = "/{workspaceId}/owner", consumes = MediaType.APPLICATION_JSON_VALUE)
    public WorkspaceResponse transferOwnership(
            @PathVariable UUID workspaceId,
            @Valid @RequestBody TransferOwnershipRequest request,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceService.transferOwnership(workspaceId, request.userId(), currentUser);
    }

    @Operation(summary = "Record work activity in a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Activity recorded"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "404", description = "Workspace not found or not a member")
    })
    @PostMapping("/{workspaceId}/activity")
    public ResponseEntity<Void> recordActivity(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal User currentUser
    ) {
        workspaceService.recordActivity(workspaceId, currentUser);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "List workspace members")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Workspace members"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "404", description = "Workspace not found or not a member")
    })
    @GetMapping("/{workspaceId}/members")
    public List<WorkspaceMemberResponse> listMembers(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceService.listMembers(workspaceId, currentUser);
    }

    @Operation(summary = "Add a member to a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Member added"),
            @ApiResponse(responseCode = "400", description = "Invalid request"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace or user not found"),
            @ApiResponse(responseCode = "409", description = "Member already exists or workspace is full")
    })
    @PostMapping(path = "/{workspaceId}/members", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<WorkspaceMemberResponse> addMember(
            @PathVariable UUID workspaceId,
            @Valid @RequestBody AddMemberRequest request,
            @AuthenticationPrincipal User currentUser
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(workspaceService.addMember(workspaceId, request, currentUser));
    }

    @Operation(summary = "Change a workspace member's role")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Member role updated"),
            @ApiResponse(responseCode = "400", description = "Invalid request"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace or member not found"),
            @ApiResponse(responseCode = "409", description = "Cannot demote the last team lead")
    })
    @PatchMapping(path = "/{workspaceId}/members/{userId}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public WorkspaceMemberResponse updateMemberRole(
            @PathVariable UUID workspaceId,
            @PathVariable UUID userId,
            @Valid @RequestBody UpdateMemberRoleRequest request,
            @AuthenticationPrincipal User currentUser
    ) {
        return workspaceService.updateMemberRole(workspaceId, userId, request, currentUser);
    }

    @Operation(summary = "Remove a member from a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Member removed"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "Workspace or member not found"),
            @ApiResponse(responseCode = "409", description = "Cannot remove the last team lead")
    })
    @DeleteMapping("/{workspaceId}/members/{userId}")
    public ResponseEntity<Void> removeMember(
            @PathVariable UUID workspaceId,
            @PathVariable UUID userId,
            @AuthenticationPrincipal User currentUser
    ) {
        workspaceService.removeMember(workspaceId, userId, currentUser);
        return ResponseEntity.noContent().build();
    }
}
