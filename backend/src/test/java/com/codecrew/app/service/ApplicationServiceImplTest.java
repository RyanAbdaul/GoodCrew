package com.codecrew.app.service;

import com.codecrew.app.entity.Application;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.exception.ApplicantWorkspaceLimitExceededException;
import com.codecrew.app.exception.NotAllowedToApplyForThisWorkspace;
import com.codecrew.app.repository.ApplicationRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.impl.ApplicationServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.access.AccessDeniedException;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ApplicationServiceImplTest {

    @Mock
    private ApplicationRepository applicationRepository;

    @Mock
    private WorkspaceRepository workspaceRepository;

    @Mock
    private WorkspaceMemberRepository workspaceMemberRepository;

    @InjectMocks
    private ApplicationServiceImpl applicationService;

    @Test
    void acceptsApplicationAndAddsApplicantAsMember() {
        // Arrange
        User owner = user("Owner");
        User applicant = user("Applicant");
        Workspace workspace = workspace("Accept Test", owner);
        Application application = application(workspace, applicant);
        WorkspaceMember reviewer = WorkspaceMember.create(workspace, owner, WorkspaceRole.TEAM_LEAD);

        when(applicationRepository.findById(application.getId())).thenReturn(Optional.of(application));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.getId(), owner.getId())).thenReturn(Optional.of(reviewer));
        when(workspaceRepository.countForMember(applicant.getId(), null)).thenReturn(0L);
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(
                workspace.getId(), applicant.getId())).thenReturn(false);

        // Act
        applicationService.acceptApplication(application.getId(), owner);

        // Assert
        assertEquals("Accepted", application.getStatus());
        verify(workspaceMemberRepository).save(argThat(member ->
                member.getUser().getId().equals(applicant.getId())
                        && member.getWorkspace().getId().equals(workspace.getId())
                        && member.getRole() == WorkspaceRole.OTHER));
    }

    @Test
    void rejectsAcceptanceFromNonTeamLead() {
        // Arrange
        User owner = user("Owner");
        User reviewerUser = user("Reviewer");
        User applicant = user("Applicant");
        Workspace workspace = workspace("Review Test", owner);
        Application application = application(workspace, applicant);
        WorkspaceMember reviewer = WorkspaceMember.create(
                workspace, reviewerUser, WorkspaceRole.BACKEND_DEVELOPER);

        when(applicationRepository.findById(application.getId())).thenReturn(Optional.of(application));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.getId(), reviewerUser.getId())).thenReturn(Optional.of(reviewer));

        // Act
        assertThrows(
                AccessDeniedException.class,
                () -> applicationService.acceptApplication(application.getId(), reviewerUser)
        );

        // Assert
        assertEquals("Pending", application.getStatus());
        verify(workspaceMemberRepository, never()).save(any(WorkspaceMember.class));
    }

    @Test
    void rejectsAcceptanceWhenApplicantIsInThreeWorkspaces() {
        // Arrange
        User owner = user("Owner");
        User applicant = user("Applicant");
        Workspace workspace = workspace("Limit Test", owner);
        Application application = application(workspace, applicant);
        WorkspaceMember reviewer = WorkspaceMember.create(workspace, owner, WorkspaceRole.TEAM_LEAD);

        when(applicationRepository.findById(application.getId())).thenReturn(Optional.of(application));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.getId(), owner.getId())).thenReturn(Optional.of(reviewer));
        when(workspaceRepository.countForMember(applicant.getId(), null)).thenReturn(3L);

        // Act
        assertThrows(
                ApplicantWorkspaceLimitExceededException.class,
                () -> applicationService.acceptApplication(application.getId(), owner)
        );

        // Assert
        assertEquals("Pending", application.getStatus());
        verify(workspaceMemberRepository, never()).save(any(WorkspaceMember.class));
    }

    @Test
    void rejectsApplicationWhenApplicantIsInThreeWorkspaces() throws Exception {
        // Arrange
        User owner = user("Owner");
        User applicant = user("Applicant");
        Workspace workspace = workspace("Apply Limit Test", owner);

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceRepository.countForMember(applicant.getId(), null)).thenReturn(3L);

        // Act
        assertThrows(
                NotAllowedToApplyForThisWorkspace.class,
                () -> applicationService.applyForWorkspace(workspace.getId(), validCv(), applicant)
        );

        // Assert
        verify(applicationRepository, never()).save(any(Application.class));
    }

    @Test
    void allowsApplicationWhenApplicantIsInTwoWorkspaces() throws Exception {
        // Arrange
        User owner = user("Owner");
        User applicant = user("Applicant");
        Workspace workspace = workspace("Apply Allowed Test", owner);

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceRepository.countForMember(applicant.getId(), null)).thenReturn(2L);
        when(applicationRepository.findByApplicantId(applicant.getId())).thenReturn(List.of());
        when(applicationRepository.findByApplicantIdAndWorkspaceId(
                applicant.getId(), workspace.getId())).thenReturn(null);

        // Act
        applicationService.applyForWorkspace(workspace.getId(), validCv(), applicant);

        // Assert
        verify(applicationRepository).save(any(Application.class));
    }

    @Test
    void rejectsApplicationAfterFiveApplicationsToday() throws Exception {
        // Arrange
        User owner = user("Owner");
        User applicant = user("Applicant");
        Workspace workspace = workspace("Daily Limit Test", owner);
        List<Application> applications = new ArrayList<>();
        for (int index = 0; index < 5; index++) {
            applications.add(application(workspace("Old " + index, owner), applicant));
        }

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceRepository.countForMember(applicant.getId(), null)).thenReturn(0L);
        when(applicationRepository.findByApplicantId(applicant.getId())).thenReturn(applications);

        // Act
        assertThrows(
                NotAllowedToApplyForThisWorkspace.class,
                () -> applicationService.applyForWorkspace(workspace.getId(), validCv(), applicant)
        );

        // Assert
        verify(applicationRepository, never()).save(any(Application.class));
    }

    @Test
    void allowsApplicationWhenFewerThanFiveApplicationsToday() throws Exception {
        // Arrange
        User owner = user("Owner");
        User applicant = user("Applicant");
        Workspace workspace = workspace("Daily Allowed Test", owner);
        List<Application> applications = new ArrayList<>();
        for (int index = 0; index < 4; index++) {
            applications.add(application(workspace("Old " + index, owner), applicant));
        }

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceRepository.countForMember(applicant.getId(), null)).thenReturn(0L);
        when(applicationRepository.findByApplicantId(applicant.getId())).thenReturn(applications);
        when(applicationRepository.findByApplicantIdAndWorkspaceId(
                applicant.getId(), workspace.getId())).thenReturn(null);

        // Act
        applicationService.applyForWorkspace(workspace.getId(), validCv(), applicant);

        // Assert
        verify(applicationRepository).save(any(Application.class));
    }

    private User user(String name) {
        User user = User.create(name, name.toLowerCase() + "-" + UUID.randomUUID() + "@example.com", "hash");
        user.setId(UUID.randomUUID());
        return user;
    }

    private Workspace workspace(String title, User owner) {
        Workspace workspace = Workspace.create(title, "Test workspace", null, owner);
        workspace.setId(UUID.randomUUID());
        return workspace;
    }

    private Application application(Workspace workspace, User applicant) {
        Timestamp now = Timestamp.from(Instant.now());
        Application application = new Application();
        application.setId(UUID.randomUUID());
        application.setWorkspace(workspace);
        application.setApplicant(applicant);
        application.setStatus("Pending");
        application.setApplicantCv(new byte[]{1});
        application.setCreatedAt(now);
        application.setUpdatedAt(now);
        application.setLastAppliedAt(now);
        return application;
    }

    private MockMultipartFile validCv() {
        return new MockMultipartFile(
                "cv",
                "cv.pdf",
                "application/pdf",
                "%PDF-1.4\nApplication CV\n".getBytes(StandardCharsets.UTF_8)
        );
    }
}
