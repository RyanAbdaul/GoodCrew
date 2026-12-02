package com.codecrew.app.controller;

import com.codecrew.app.config.OpenApiConfig;
import com.codecrew.app.dto.repository.request.LinkRepositoryRequest;
import com.codecrew.app.dto.repository.request.UpdateAiContextRequest;
import com.codecrew.app.dto.repository.response.AiContextResponse;
import com.codecrew.app.dto.repository.response.RepositoryFileResponse;
import com.codecrew.app.dto.repository.response.RepositoryResponse;
import com.codecrew.app.dto.repository.response.RepositoryTreeResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.RepositoryService;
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
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping(path = "/api/v1/workspaces/{workspaceId}/repository", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
@Tag(name = "Workspace repository")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
public class RepositoryController {

    private final RepositoryService repositoryService;

    @Operation(summary = "Get the repository linked to a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Repository link"),
            @ApiResponse(responseCode = "204", description = "No repository linked yet"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "404", description = "Workspace not found or not a member")
    })
    @GetMapping
    public ResponseEntity<RepositoryResponse> get(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal User currentUser
    ) {
        RepositoryResponse repository = repositoryService.get(workspaceId, currentUser);
        return repository == null
                ? ResponseEntity.noContent().build()
                : ResponseEntity.ok(repository);
    }

    @Operation(summary = "Link a GitHub repository to a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Repository linked"),
            @ApiResponse(responseCode = "400", description = "Invalid repository URL"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "GitHub repository not found"),
            @ApiResponse(responseCode = "429", description = "GitHub rate limit reached")
    })
    @PutMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public RepositoryResponse link(
            @PathVariable UUID workspaceId,
            @Valid @RequestBody LinkRepositoryRequest request,
            @AuthenticationPrincipal User currentUser
    ) {
        return repositoryService.link(workspaceId, request, currentUser);
    }

    @Operation(summary = "Unlink the repository from a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Repository unlinked"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead")
    })
    @DeleteMapping
    public ResponseEntity<Void> unlink(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal User currentUser
    ) {
        repositoryService.unlink(workspaceId, currentUser);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "List repository files in a directory")
    @GetMapping("/tree")
    public RepositoryTreeResponse tree(
            @PathVariable UUID workspaceId,
            @RequestParam(required = false) String path,
            @AuthenticationPrincipal User currentUser
    ) {
        return repositoryService.tree(workspaceId, path, currentUser);
    }

    @Operation(summary = "Read a text file from the linked repository")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "File content"),
            @ApiResponse(responseCode = "404", description = "File not found"),
            @ApiResponse(responseCode = "413", description = "File is too large to read"),
            @ApiResponse(responseCode = "415", description = "File is not text")
    })
    @GetMapping("/file")
    public RepositoryFileResponse file(
            @PathVariable UUID workspaceId,
            @RequestParam String path,
            @AuthenticationPrincipal User currentUser
    ) {
        return repositoryService.file(workspaceId, path, currentUser);
    }

    @Operation(summary = "List the files pinned to the Crew AI context")
    @GetMapping("/ai-context")
    public AiContextResponse aiContext(
            @PathVariable UUID workspaceId,
            @AuthenticationPrincipal User currentUser
    ) {
        return repositoryService.aiContext(workspaceId, currentUser);
    }

    @Operation(summary = "Replace the files pinned to the Crew AI context")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Context updated"),
            @ApiResponse(responseCode = "400", description = "Invalid path list"),
            @ApiResponse(responseCode = "403", description = "Current user is not a team lead"),
            @ApiResponse(responseCode = "404", description = "One of the files does not exist")
    })
    @PutMapping(path = "/ai-context", consumes = MediaType.APPLICATION_JSON_VALUE)
    public AiContextResponse updateAiContext(
            @PathVariable UUID workspaceId,
            @Valid @RequestBody UpdateAiContextRequest request,
            @AuthenticationPrincipal User currentUser
    ) {
        return repositoryService.updateAiContext(workspaceId, request, currentUser);
    }
}
