package com.codecrew.app.service;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.dto.application.request.UpdateApplicationRequest;
import com.codecrew.app.entity.Application;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.entity.WorkspaceStatus;
import com.codecrew.app.exception.ApplicantWorkspaceLimitExceededException;
import com.codecrew.app.exception.CVNotFoundException;
import com.codecrew.app.exception.InvalidCvFileException;
import com.codecrew.app.exception.NotAllowedToApplyForThisWorkspace;
import com.codecrew.app.repository.ApplicationRepository;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
class ApplicationServiceIntegrationTest {

    @Autowired
    private ApplicationService applicationService;

    @Autowired
    private ApplicationRepository applicationRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void listsApplicationsByWorkspaceIdAndStatus() {
        // Arrange
        User owner = saveUser("Workspace Owner");
        User applicant = saveUser("Workspace Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Application Test", "Application listing test", null, owner)
        );
        Application application = saveApplication(workspace, applicant, "Pending");

        // Act
        List<Application> applications = applicationService.findWorkspaceApplications(
                workspace.getId(),
                "Pending"
        );

        // Assert
        assertEquals(1, applications.size());
        assertEquals(application.getId(), applications.getFirst().getId());
        assertEquals(workspace.getId(), applications.getFirst().getWorkspace().getId());
    }

    @Test
    void returnsOnlyApplicationsMatchingTheRequestedStatus() {
        // Arrange
        User owner = saveUser("Status Owner");
        User applicant = saveUser("Rejected Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Status Test", "Application status test", null, owner)
        );
        saveApplication(workspace, applicant, "Rejected");

        // Act
        List<Application> applications = applicationService.findWorkspaceApplications(
                workspace.getId(),
                "Pending"
        );

        // Assert
        assertEquals(0, applications.size());
    }

    @Test
    void includesAllStatusesWhenUserStatusFilterIsOmitted() {
        // Arrange
        User owner = saveUser("User Status Owner");
        User applicant = saveUser("User Status Applicant");
        Workspace pendingWorkspace = workspaceRepository.save(
                Workspace.create("Pending Workspace", "Pending application", null, owner)
        );
        Workspace rejectedWorkspace = workspaceRepository.save(
                Workspace.create("Rejected Workspace", "Rejected application", null, owner)
        );
        saveApplication(pendingWorkspace, applicant, "Pending");
        saveApplication(rejectedWorkspace, applicant, "Rejected");
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(applicant, null, List.of())
        );

        // Act
        List<Application> applications = applicationService.findUserApplications(null);

        // Assert
        assertEquals(2, applications.size());
    }

    @Test
    void throwsCvNotFoundWhenStoredCvIsEmpty() throws IOException {
        // Arrange
        User owner = saveUser("Missing Cv Owner");
        User applicant = saveUser("Missing Cv Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Missing CV", "Missing CV lookup", null, owner)
        );
        Application application = saveApplication(workspace, applicant, "Pending");
        application.setApplicantCv(new byte[0]);
        applicationRepository.save(application);

        // Act
        CVNotFoundException exception = assertThrows(
                CVNotFoundException.class,
                () -> applicationService.getApplicationCV(application.getId(), applicant)
        );

        // Assert
        assertEquals(
                "CV for application with id " + application.getId() + " does not exist",
                exception.getMessage()
        );
    }

    @Test
    void rejectsApplicationToClosedWorkspace() {
        // Arrange
        User owner = saveUser("Closed Workspace Owner");
        User applicant = saveUser("Closed Workspace Applicant");
        Workspace workspace = Workspace.create(
                "Closed Workspace", "Closed workspace application", null, owner
        );
        workspace.setStatus(WorkspaceStatus.CLOSED);
        workspaceRepository.save(workspace);
        MockMultipartFile cv = new MockMultipartFile(
                "cv",
                "cv.pdf",
                "application/pdf",
                "%PDF-1.4\nClosed workspace CV\n".getBytes(StandardCharsets.UTF_8)
        );

        // Act
        assertThrows(
                NotAllowedToApplyForThisWorkspace.class,
                () -> applicationService.applyForWorkspace(workspace.getId(), cv, applicant)
        );

        // Assert
        assertEquals(0, applicationRepository.findByWorkspaceId(workspace.getId()).size());
    }

    @Test
    void rejectsEmptyCvWhenUpdatingApplication() {
        // Arrange
        User owner = saveUser("Empty Cv Owner");
        User applicant = saveUser("Empty Cv Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Empty CV", "Empty CV update", null, owner)
        );
        Application application = saveApplication(workspace, applicant, "Pending");
        byte[] originalCv = application.getApplicantCv();
        MockMultipartFile emptyCv = new MockMultipartFile(
                "cv", "cv.pdf", "application/pdf", new byte[0]
        );
        UpdateApplicationRequest request = new UpdateApplicationRequest(application.getId(), emptyCv);

        // Act
        InvalidCvFileException exception = assertThrows(
                InvalidCvFileException.class,
                () -> applicationService.updateApplication(request, applicant)
        );

        // Assert
        assertEquals(
                "CV must be a non-empty PDF, DOC, or DOCX file no larger than 5 MB",
                exception.getMessage()
        );
        assertArrayEquals(
                originalCv,
                applicationRepository.findById(application.getId()).orElseThrow().getApplicantCv()
        );
    }

    @Test
    void rejectsUnsupportedCvTypeWhenUpdatingApplication() {
        // Arrange
        User owner = saveUser("Unsupported Cv Owner");
        User applicant = saveUser("Unsupported Cv Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Unsupported CV", "Unsupported CV update", null, owner)
        );
        Application application = saveApplication(workspace, applicant, "Pending");
        MockMultipartFile textCv = new MockMultipartFile(
                "cv", "cv.txt", "text/plain", "not a cv".getBytes(StandardCharsets.UTF_8)
        );
        UpdateApplicationRequest request = new UpdateApplicationRequest(application.getId(), textCv);

        // Act
        assertThrows(
                InvalidCvFileException.class,
                () -> applicationService.updateApplication(request, applicant)
        );

        // Assert
        assertArrayEquals(
                application.getApplicantCv(),
                applicationRepository.findById(application.getId()).orElseThrow().getApplicantCv()
        );
    }

    @Test
    void rejectsPdfExtensionWhenContentsAreNotPdf() {
        // Arrange
        User owner = saveUser("Spoofed Cv Owner");
        User applicant = saveUser("Spoofed Cv Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Spoofed CV", "Spoofed CV update", null, owner)
        );
        Application application = saveApplication(workspace, applicant, "Pending");
        MockMultipartFile fakePdf = new MockMultipartFile(
                "cv", "cv.pdf", "application/pdf", "not a pdf".getBytes(StandardCharsets.UTF_8)
        );
        UpdateApplicationRequest request = new UpdateApplicationRequest(application.getId(), fakePdf);

        // Act
        assertThrows(
                InvalidCvFileException.class,
                () -> applicationService.updateApplication(request, applicant)
        );

        // Assert
        assertArrayEquals(
                application.getApplicantCv(),
                applicationRepository.findById(application.getId()).orElseThrow().getApplicantCv()
        );
    }

    @Test
    void updatesCvAndTimestampWhenCvIsValid() throws IOException {
        // Arrange
        User owner = saveUser("Updated Cv Owner");
        User applicant = saveUser("Updated Cv Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Updated CV", "Valid CV update", null, owner)
        );
        Application application = saveApplication(workspace, applicant, "Pending");
        Timestamp oldUpdatedAt = Timestamp.from(Instant.now().minusSeconds(86_400));
        jdbcTemplate.update(
                "update application.applications set updated_at = ? where id = ?",
                oldUpdatedAt,
                application.getId()
        );
        MockMultipartFile pdfCv = new MockMultipartFile(
                "cv",
                "cv.pdf",
                "application/pdf",
                "%PDF-1.4\nUpdated CV\n".getBytes(StandardCharsets.UTF_8)
        );
        UpdateApplicationRequest request = new UpdateApplicationRequest(application.getId(), pdfCv);

        // Act
        applicationService.updateApplication(request, applicant);

        // Assert
        Application updated = applicationRepository.findById(application.getId()).orElseThrow();
        assertTrue(updated.getUpdatedAt().toInstant().isAfter(oldUpdatedAt.toInstant()));
        assertEquals("Updated CV", new String(updated.getApplicantCv(), StandardCharsets.UTF_8)
                .lines()
                .skip(1)
                .findFirst()
                .orElseThrow());
    }

    @Test
    void acceptsApplicationAndAddsApplicantAsMember() {
        // Arrange
        User owner = saveUser("Accept Owner");
        User applicant = saveUser("Accept Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Accept Test", "Application acceptance test", null, owner)
        );
        addMember(workspace, owner, WorkspaceRole.TEAM_LEAD);
        Application application = saveApplication(workspace, applicant, "Pending");

        // Act
        applicationService.acceptApplication(application.getId(), owner);

        // Assert
        assertEquals(
                "Accepted",
                applicationRepository.findById(application.getId()).orElseThrow().getStatus()
        );
        WorkspaceMember member = workspaceMemberRepository
                .findByIdWorkspaceIdAndIdUserId(workspace.getId(), applicant.getId())
                .orElseThrow();
        assertEquals(WorkspaceRole.OTHER, member.getRole());
    }

    @Test
    void rejectsApplicationAcceptanceFromNonTeamLead() {
        // Arrange
        User owner = saveUser("Review Owner");
        User reviewer = saveUser("Review Member");
        User applicant = saveUser("Review Applicant");
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Review Test", "Application review test", null, owner)
        );
        addMember(workspace, owner, WorkspaceRole.TEAM_LEAD);
        addMember(workspace, reviewer, WorkspaceRole.BACKEND_DEVELOPER);
        Application application = saveApplication(workspace, applicant, "Pending");

        // Act
        assertThrows(
                AccessDeniedException.class,
                () -> applicationService.acceptApplication(application.getId(), reviewer)
        );

        // Assert
        assertEquals(
                "Pending",
                applicationRepository.findById(application.getId()).orElseThrow().getStatus()
        );
    }

    @Test
    void rejectsApplicationAcceptanceWhenApplicantIsInThreeWorkspaces() {
        // Arrange
        User owner = saveUser("Limit Owner");
        User applicant = saveUser("Limit Applicant");
        addMemberships(applicant, owner, 3);
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Limit Test", "Applicant limit test", null, owner)
        );
        addMember(workspace, owner, WorkspaceRole.TEAM_LEAD);
        Application application = saveApplication(workspace, applicant, "Pending");

        // Act
        assertThrows(
                ApplicantWorkspaceLimitExceededException.class,
                () -> applicationService.acceptApplication(application.getId(), owner)
        );

        // Assert
        assertFalse(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(
                workspace.getId(), applicant.getId()));
        assertEquals(
                "Pending",
                applicationRepository.findById(application.getId()).orElseThrow().getStatus()
        );
    }

    @Test
    void rejectsApplicationWhenApplicantIsInThreeWorkspaces() {
        // Arrange
        User owner = saveUser("Apply Limit Owner");
        User applicant = saveUser("Apply Limit Applicant");
        addMemberships(applicant, owner, 3);
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Apply Limit Test", "Application limit test", null, owner)
        );

        // Act
        assertThrows(
                NotAllowedToApplyForThisWorkspace.class,
                () -> applicationService.applyForWorkspace(
                        workspace.getId(), validCv(), applicant)
        );

        // Assert
        assertEquals(0, applicationRepository.findByWorkspaceId(workspace.getId()).size());
    }

    @Test
    void allowsApplicationWhenApplicantIsInTwoWorkspaces() throws IOException {
        // Arrange
        User owner = saveUser("Apply Allowed Owner");
        User applicant = saveUser("Apply Allowed Applicant");
        addMemberships(applicant, owner, 2);
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Apply Allowed Test", "Application allowed test", null, owner)
        );

        // Act
        applicationService.applyForWorkspace(workspace.getId(), validCv(), applicant);

        // Assert
        assertEquals(1, applicationRepository.findByWorkspaceId(workspace.getId()).size());
    }

    @Test
    void rejectsApplicationAfterFiveApplicationsToday() {
        // Arrange
        User owner = saveUser("Daily Limit Owner");
        User applicant = saveUser("Daily Limit Applicant");
        addApplicationsToday(applicant, owner, 5);
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Daily Limit Test", "Daily application limit test", null, owner)
        );

        // Act
        assertThrows(
                NotAllowedToApplyForThisWorkspace.class,
                () -> applicationService.applyForWorkspace(
                        workspace.getId(), validCv(), applicant)
        );

        // Assert
        assertEquals(0, applicationRepository.findByWorkspaceId(workspace.getId()).size());
    }

    @Test
    void allowsApplicationWhenFewerThanFiveApplicationsToday() throws IOException {
        // Arrange
        User owner = saveUser("Daily Allowed Owner");
        User applicant = saveUser("Daily Allowed Applicant");
        addApplicationsToday(applicant, owner, 4);
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Daily Allowed Test", "Daily application allowed test", null, owner)
        );

        // Act
        applicationService.applyForWorkspace(workspace.getId(), validCv(), applicant);

        // Assert
        assertEquals(1, applicationRepository.findByWorkspaceId(workspace.getId()).size());
    }

    private void addMemberships(User applicant, User owner, int count) {
        for (int index = 0; index < count; index++) {
            Workspace workspace = workspaceRepository.save(
                    Workspace.create(
                            "Membership " + index,
                            "Applicant membership " + index,
                            null,
                            owner
                    )
            );
            addMember(workspace, applicant, WorkspaceRole.OTHER);
        }
    }

    private void addApplicationsToday(User applicant, User owner, int count) {
        for (int index = 0; index < count; index++) {
            Workspace workspace = workspaceRepository.save(
                    Workspace.create(
                            "Application " + index,
                            "Applicant application " + index,
                            null,
                            owner
                    )
            );
            saveApplication(workspace, applicant, "Pending");
        }
    }

    private void addMember(Workspace workspace, User user, WorkspaceRole role) {
        workspaceMemberRepository.save(WorkspaceMember.create(workspace, user, role));
    }

    private MockMultipartFile validCv() {
        return new MockMultipartFile(
                "cv",
                "cv.pdf",
                "application/pdf",
                "%PDF-1.4\nApplication CV\n".getBytes(StandardCharsets.UTF_8)
        );
    }

    private User saveUser(String name) {
        String email = name.toLowerCase().replace(" ", ".") + "-" + UUID.randomUUID() + "@example.com";
        return userRepository.save(User.create(name, email, "password-hash"));
    }

    private Application saveApplication(Workspace workspace, User applicant, String status) {
        Timestamp now = Timestamp.from(Instant.now());
        Application application = new Application();
        application.setWorkspace(workspace);
        application.setApplicant(applicant);
        application.setStatus(status);
        application.setApplicantCv(new byte[]{1});
        application.setCreatedAt(now);
        application.setUpdatedAt(now);
        application.setLastAppliedAt(now);
        return applicationRepository.save(application);
    }
}
