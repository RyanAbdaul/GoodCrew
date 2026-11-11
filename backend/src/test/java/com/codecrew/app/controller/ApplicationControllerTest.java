package com.codecrew.app.controller;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.dto.application.request.UpdateApplicationRequest;
import com.codecrew.app.entity.Application;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.exception.ApplicationNotExistException;
import com.codecrew.app.exception.CVNotFoundException;
import com.codecrew.app.exception.InvalidCvFileException;
import com.codecrew.app.exception.NotAllowedToApplyForThisWorkspace;
import com.codecrew.app.exception.NotAuthorizedToUpdateApplicationException;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.service.ApplicationService;
import com.codecrew.app.service.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class ApplicationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private ApplicationService applicationService;

    @Test
    void listsCurrentUserApplications() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        Application application = application(user);
        when(applicationService.findUserApplications("Pending")).thenReturn(List.of(application));

        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/applications")
                .param("status", "Pending")
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(application.getId().toString()))
                .andExpect(jsonPath("$[0].workspaceId").value(application.getWorkspace().getId().toString()))
                .andExpect(jsonPath("$[0].applicantId").value(user.getId().toString()))
                .andExpect(jsonPath("$[0].status").value("Pending"));
    }

    @Test
    void rejectsUnauthenticatedUserApplicationList() throws Exception {
        // Arrange
        String status = "Pending";

        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/applications")
                .param("status", status));

        // Assert
        result.andExpect(status().isUnauthorized());
    }

    @Test
    void listsCurrentUserApplicationsWhenStatusIsOmitted() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        Application application = application(user);
        when(applicationService.findUserApplications(null)).thenReturn(List.of(application));

        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/applications")
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(application.getId().toString()));
    }

    @Test
    void listsWorkspaceApplications() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        Application application = application(user);
        UUID workspaceId = application.getWorkspace().getId();
        when(applicationService.findWorkspaceApplications(workspaceId, "Pending"))
                .thenReturn(List.of(application));

        // Act
        ResultActions result = mockMvc.perform(get(
                        "/api/v1/applications/workspaces/{workspaceId}", workspaceId)
                .param("status", "Pending")
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(application.getId().toString()))
                .andExpect(jsonPath("$[0].workspaceId").value(workspaceId.toString()));
    }

    @Test
    void rejectsUnauthenticatedWorkspaceApplicationList() throws Exception {
        // Arrange
        UUID workspaceId = UUID.randomUUID();

        // Act
        ResultActions result = mockMvc.perform(get(
                        "/api/v1/applications/workspaces/{workspaceId}", workspaceId)
                .param("status", "Pending"));

        // Assert
        result.andExpect(status().isUnauthorized());
    }

    @Test
    void appliesForWorkspace() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID workspaceId = UUID.randomUUID();
        MockMultipartFile cv = new MockMultipartFile("cv", "cv.pdf", "application/pdf", new byte[]{1});

        // Act
        ResultActions result = mockMvc.perform(multipart(
                        HttpMethod.POST, "/api/v1/applications/workspaces/{workspaceId}", workspaceId)
                .file(cv)
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isCreated());
        verify(applicationService).applyForWorkspace(
                eq(workspaceId), any(MultipartFile.class), any(User.class));
    }

    @Test
    void rejectsUnauthenticatedWorkspaceApplication() throws Exception {
        // Arrange
        UUID workspaceId = UUID.randomUUID();
        MockMultipartFile cv = new MockMultipartFile("cv", "cv.pdf", "application/pdf", new byte[]{1});

        // Act
        ResultActions result = mockMvc.perform(multipart(
                        HttpMethod.POST, "/api/v1/applications/workspaces/{workspaceId}", workspaceId)
                .file(cv));

        // Assert
        result.andExpect(status().isUnauthorized());
    }

    @Test
    void returnsConflictWhenApplicationIsNotAllowed() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID workspaceId = UUID.randomUUID();
        MockMultipartFile cv = new MockMultipartFile(
                "cv",
                "cv.pdf",
                "application/pdf",
                "%PDF-1.4\n".getBytes(StandardCharsets.UTF_8)
        );
        doThrow(new NotAllowedToApplyForThisWorkspace())
                .when(applicationService)
                .applyForWorkspace(eq(workspaceId), any(MultipartFile.class), any(User.class));

        // Act
        ResultActions result = mockMvc.perform(multipart(
                        HttpMethod.POST, "/api/v1/applications/workspaces/{workspaceId}", workspaceId)
                .file(cv)
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(
                        "Cannot apply for this workspace. Please try again later"));
    }

    @Test
    void rejectsWorkspaceApplicationWithoutCv() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID workspaceId = UUID.randomUUID();

        // Act
        ResultActions result = mockMvc.perform(multipart(
                        HttpMethod.POST, "/api/v1/applications/workspaces/{workspaceId}", workspaceId)
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("cv must not be null"));
        verify(applicationService, never()).applyForWorkspace(
                any(UUID.class), any(MultipartFile.class), any(User.class));
    }

    @Test
    void returnsNotFoundWhenApplicationCvIsMissing() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID applicationId = UUID.randomUUID();
        when(applicationService.getApplicationCV(eq(applicationId), any(User.class)))
                .thenThrow(new CVNotFoundException(applicationId));

        // Act
        ResultActions result = mockMvc.perform(get(
                        "/api/v1/applications/{applicationId}", applicationId)
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value(
                        "CV for application with id " + applicationId + " does not exist"));
    }

    @Test
    void deletesApplication() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID applicationId = UUID.randomUUID();

        // Act
        ResultActions result = mockMvc.perform(delete("/api/v1/applications/{applicationId}", applicationId)
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isNoContent());
        verify(applicationService).deleteApplication(eq(applicationId), any(User.class));
    }

    @Test
    void rejectsUnauthenticatedApplicationDeletion() throws Exception {
        // Arrange
        UUID applicationId = UUID.randomUUID();

        // Act
        ResultActions result = mockMvc.perform(delete("/api/v1/applications/{applicationId}", applicationId));

        // Assert
        result.andExpect(status().isUnauthorized());
    }

    @Test
    void returnsNotFoundWhenDeletingMissingApplication() throws Exception {        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID applicationId = UUID.randomUUID();
        doThrow(new ApplicationNotExistException(applicationId))
                .when(applicationService)
                .deleteApplication(eq(applicationId), any(User.class));

        // Act
        ResultActions result = mockMvc.perform(delete(
                        "/api/v1/applications/{applicationId}", applicationId)
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value(
                        "Application with id " + applicationId + " does not exist"));
    }

    @Test
    void updatesApplicationCv() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID applicationId = UUID.randomUUID();
        MockMultipartFile cv = new MockMultipartFile("cv", "updated-cv.pdf", "application/pdf", new byte[]{1});

        // Act
        ResultActions result = mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/applications")
                .file(cv)
                .param("applicationId", applicationId.toString())
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isNoContent());
        verify(applicationService).updateApplication(argThat(request ->
                request.applicationId().equals(applicationId)
                        && request.cv().getOriginalFilename().equals("updated-cv.pdf")), any(User.class));
    }

    @Test
    void rejectsApplicationUpdateWithoutCv() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID applicationId = UUID.randomUUID();

        // Act
        ResultActions result = mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/applications")
                .param("applicationId", applicationId.toString())
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isBadRequest());
        verify(applicationService, never()).updateApplication(any(UpdateApplicationRequest.class), any(User.class));
    }

    @Test
    void returnsForbiddenWhenUpdatingAnotherApplicantsCv() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID applicationId = UUID.randomUUID();
        MockMultipartFile cv = new MockMultipartFile(
                "cv",
                "cv.pdf",
                "application/pdf",
                "%PDF-1.4\n".getBytes(StandardCharsets.UTF_8)
        );
        doThrow(new NotAuthorizedToUpdateApplicationException())
                .when(applicationService)
                .updateApplication(any(UpdateApplicationRequest.class), any(User.class));

        // Act
        ResultActions result = mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/applications")
                .file(cv)
                .param("applicationId", applicationId.toString())
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isForbidden())
                .andExpect(jsonPath("$.message").value(
                        "You are not authorized to update this application"));
    }

    @Test
    void returnsBadRequestWhenApplicationCvIsInvalid() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        UUID applicationId = UUID.randomUUID();
        MockMultipartFile cv = new MockMultipartFile(
                "cv",
                "cv.txt",
                "text/plain",
                "not a cv".getBytes(StandardCharsets.UTF_8)
        );
        doThrow(new InvalidCvFileException())
                .when(applicationService)
                .updateApplication(any(UpdateApplicationRequest.class), any(User.class));

        // Act
        ResultActions result = mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/applications")
                .file(cv)
                .param("applicationId", applicationId.toString())
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "CV must be a non-empty PDF, DOC, or DOCX file no larger than 5 MB"));
    }

    private Application application(User applicant) {
        Workspace workspace = Workspace.create("Alpha", "Project description", null, applicant);
        workspace.setId(UUID.randomUUID());

        Application application = new Application();
        application.setId(UUID.randomUUID());
        application.setWorkspace(workspace);
        application.setApplicant(applicant);
        application.setStatus("Pending");
        application.setCreatedAt(Timestamp.from(Instant.parse("2026-01-01T10:00:00Z")));
        application.setUpdatedAt(Timestamp.from(Instant.parse("2026-01-02T10:00:00Z")));
        application.setLastAppliedAt(Timestamp.from(Instant.parse("2026-01-01T10:00:00Z")));
        return application;
    }

    private User saveUser(String name) {
        String email = name.toLowerCase().replace(" ", ".") + "-" + UUID.randomUUID() + "@example.com";
        return userRepository.save(User.create(name, email, "password-hash"));
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateAccessToken(user);
    }
}
