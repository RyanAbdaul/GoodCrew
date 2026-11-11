package com.codecrew.app.controller;

import com.codecrew.app.config.OpenApiConfig;
import com.codecrew.app.dto.application.request.UpdateApplicationRequest;
import com.codecrew.app.dto.application.response.ApplicationResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.ApplicationService;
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
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping(path = "/api/v1/applications", produces = MediaType.APPLICATION_JSON_VALUE)
@RequiredArgsConstructor
@Tag(name = "Applications")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
public class ApplicationController {

    private final ApplicationService applicationService;

    @Operation(summary = "List the current user's applications")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Applications returned"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token")
    })
    @GetMapping
    public List<ApplicationResponse> getUserApplications(
            @RequestParam(required = false) String status
    ) {
        return applicationService.findUserApplications(status).stream()
                .map(ApplicationResponse::from)
                .toList();
    }
    @Operation(summary = "View an application's CV")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "CV returned"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not the applicant"),
            @ApiResponse(responseCode = "404", description = "Application or CV not found")
    })
    @GetMapping("/{applicationId}")
    public ResponseEntity<byte[]> viewApplicationCV(
            @PathVariable UUID applicationId,
            @AuthenticationPrincipal User currentUser
    ) throws IOException {
        return applicationService.getApplicationCV(applicationId, currentUser);
    }

    @Operation(summary = "List applications for a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Applications returned"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token")
    })
    @GetMapping("/workspaces/{workspaceId}")
    public List<ApplicationResponse> getWorkspaceApplications(
            @PathVariable UUID workspaceId,
            @RequestParam(required = false) String status
    ) {
        return applicationService.findWorkspaceApplications(workspaceId, status).stream()
                .map(ApplicationResponse::from)
                .toList();
    }

    @Operation(summary = "Apply for a workspace")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Application created"),
            @ApiResponse(responseCode = "400", description = "Invalid request"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "409", description = "Application already exists or cannot be submitted yet"),
            @ApiResponse(responseCode = "413", description = "CV exceeds the 5 MB limit")
    })
    @PostMapping(path = "/workspaces/{workspaceId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Void> applyForWorkspace(
            @PathVariable UUID workspaceId,
            @RequestPart("cv") MultipartFile cv,
            @AuthenticationPrincipal User currentUser
    ) throws IOException {
        applicationService.applyForWorkspace(workspaceId, cv, currentUser);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @Operation(summary = "Withdraw an application")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Application deleted"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not the applicant"),
            @ApiResponse(responseCode = "404", description = "Application not found")
    })
    @DeleteMapping("/{applicationId}")
    public ResponseEntity<Void> deleteApplication(
            @PathVariable UUID applicationId,
            @AuthenticationPrincipal User currentUser
    ) {
        applicationService.deleteApplication(applicationId, currentUser);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Replace an application's CV")
    @ApiResponses({
            @ApiResponse(responseCode = "204", description = "Application updated"),
            @ApiResponse(responseCode = "400", description = "Invalid request or CV file"),
            @ApiResponse(responseCode = "401", description = "Missing or invalid access token"),
            @ApiResponse(responseCode = "403", description = "Current user is not the applicant"),
            @ApiResponse(responseCode = "404", description = "Application not found"),
            @ApiResponse(responseCode = "413", description = "CV exceeds the 5 MB limit")
    })
    @PatchMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Void> updateApplication(
            @Valid @ModelAttribute UpdateApplicationRequest request,
            @AuthenticationPrincipal User currentUser
    ) throws IOException {
        applicationService.updateApplication(request, currentUser);
        return ResponseEntity.noContent().build();
    }


}
