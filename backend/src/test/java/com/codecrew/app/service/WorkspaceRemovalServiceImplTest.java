package com.codecrew.app.service;

import com.codecrew.app.dto.removal.response.WorkspaceRemovalRequestResponse;
import com.codecrew.app.entity.RemovalDecision;
import com.codecrew.app.entity.RemovalRequestStatus;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRemovalApproval;
import com.codecrew.app.entity.WorkspaceRemovalRequest;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.exception.ApprovalAlreadyRecordedException;
import com.codecrew.app.exception.DuplicateRemovalRequestException;
import com.codecrew.app.exception.LeadManagementNotAllowedException;
import com.codecrew.app.exception.RemovalRequestResolvedException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRemovalApprovalRepository;
import com.codecrew.app.repository.WorkspaceRemovalRequestRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.impl.WorkspaceRemovalServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkspaceRemovalServiceImplTest {

    @Mock
    private WorkspaceRepository workspaceRepository;

    @Mock
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Mock
    private WorkspaceRemovalRequestRepository removalRequestRepository;

    @Mock
    private WorkspaceRemovalApprovalRepository removalApprovalRepository;

    @InjectMocks
    private WorkspaceRemovalServiceImpl workspaceRemovalService;

    @Test
    void createsPendingRequestForWorkspaceWithMultipleLeads() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User target = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceMember targetMembership = member(workspace, target, WorkspaceRole.BACKEND_DEVELOPER);
        AtomicReference<WorkspaceRemovalApproval> savedApproval = new AtomicReference<>();

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), target.getId()))
                .thenReturn(Optional.of(targetMembership));
        when(removalRequestRepository.existsInWorkspaceForTarget(
                workspace.getId(),
                target.getId(),
                RemovalRequestStatus.PENDING
        )).thenReturn(false);
        when(workspaceMemberRepository.countByIdWorkspaceIdAndRole(
                workspace.getId(),
                WorkspaceRole.TEAM_LEAD
        )).thenReturn(2L);
        when(removalRequestRepository.saveAndFlush(any(WorkspaceRemovalRequest.class)))
                .thenAnswer(invocation -> {
                    WorkspaceRemovalRequest saved = invocation.getArgument(0);
                    saved.setId(UUID.randomUUID());
                    saved.setCreatedAt(Instant.now());
                    return saved;
                });
        when(removalApprovalRepository.saveAndFlush(any(WorkspaceRemovalApproval.class)))
                .thenAnswer(invocation -> {
                    WorkspaceRemovalApproval saved = invocation.getArgument(0);
                    saved.setDecidedAt(Instant.now());
                    savedApproval.set(saved);
                    return saved;
                });
        when(removalApprovalRepository.findByIdRequestIdOrderByDecidedAtAsc(any(UUID.class)))
                .thenAnswer(invocation -> List.of(savedApproval.get()));

        // Act
        WorkspaceRemovalRequestResponse response = workspaceRemovalService.requestRemoval(
                workspace.getId(),
                target.getId(),
                lead
        );

        // Assert
        assertEquals(RemovalRequestStatus.PENDING, response.status());
        assertEquals(2, response.requiredApprovals());
        assertEquals(1, response.approvalCount());
        assertEquals(target.getId(), response.targetUserId());
        verify(workspaceMemberRepository, never()).delete(any(WorkspaceMember.class));
    }

    @Test
    void removesMemberAfterAllLeadsApprove() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User leadA = user("Grace Hopper", "grace@example.com");
        User leadB = user("Katherine Johnson", "katherine@example.com");
        User target = user("Alan Turing", "alan@example.com");
        WorkspaceRemovalRequest request = WorkspaceRemovalRequest.create(workspace, target, leadA, 2);
        request.setId(UUID.randomUUID());
        request.setCreatedAt(Instant.now());
        WorkspaceMember leadBMembership = member(workspace, leadB, WorkspaceRole.TEAM_LEAD);
        WorkspaceMember targetMembership = member(workspace, target, WorkspaceRole.BACKEND_DEVELOPER);
        WorkspaceRemovalApproval approval = WorkspaceRemovalApproval.create(
                request,
                leadB,
                RemovalDecision.APPROVED
        );
        approval.setDecidedAt(Instant.now());

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), leadB.getId()))
                .thenReturn(Optional.of(leadBMembership));
        when(removalRequestRepository.findInWorkspaceForUpdate(request.getId(), workspace.getId()))
                .thenReturn(Optional.of(request));
        when(removalApprovalRepository.existsByIdRequestIdAndIdUserId(
                request.getId(),
                leadB.getId()
        )).thenReturn(false);
        when(removalApprovalRepository.saveAndFlush(any(WorkspaceRemovalApproval.class)))
                .thenReturn(approval);
        when(removalApprovalRepository.countByIdRequestIdAndDecision(
                request.getId(),
                RemovalDecision.APPROVED
        )).thenReturn(2L);
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.getId(),
                target.getId()
        )).thenReturn(Optional.of(targetMembership));
        when(removalRequestRepository.saveAndFlush(request)).thenReturn(request);
        when(removalApprovalRepository.findByIdRequestIdOrderByDecidedAtAsc(request.getId()))
                .thenReturn(List.of(approval));

        // Act
        WorkspaceRemovalRequestResponse response = workspaceRemovalService.approve(
                workspace.getId(),
                request.getId(),
                leadB
        );

        // Assert
        assertEquals(RemovalRequestStatus.APPROVED, response.status());
        assertNotNull(response.resolvedAt());
        verify(workspaceMemberRepository).delete(targetMembership);
    }

    @Test
    void nonTeamLeadCannotApproveRemoval() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User member = user("Alan Turing", "alan@example.com");
        WorkspaceMember membership = member(workspace, member, WorkspaceRole.BACKEND_DEVELOPER);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), member.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        WorkspaceAccessDeniedException exception = assertThrows(
                WorkspaceAccessDeniedException.class,
                () -> workspaceRemovalService.approve(workspace.getId(), UUID.randomUUID(), member)
        );

        // Assert
        assertEquals("Only a team lead of this workspace can perform this action", exception.getMessage());
    }

    @Test
    void rejectsDuplicatePendingRequest() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User target = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceMember targetMembership = member(workspace, target, WorkspaceRole.BACKEND_DEVELOPER);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), target.getId()))
                .thenReturn(Optional.of(targetMembership));
        when(removalRequestRepository.existsInWorkspaceForTarget(
                workspace.getId(),
                target.getId(),
                RemovalRequestStatus.PENDING
        )).thenReturn(true);

        // Act
        DuplicateRemovalRequestException exception = assertThrows(
                DuplicateRemovalRequestException.class,
                () -> workspaceRemovalService.requestRemoval(workspace.getId(), target.getId(), lead)
        );

        // Assert
        assertEquals(
                "A pending removal request already exists for user " + target.getId(),
                exception.getMessage()
        );
    }

    @Test
    void rejectsRemovalRequestForTeamLead() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User otherLead = user("Katherine Johnson", "katherine@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceMember otherLeadMembership = member(workspace, otherLead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), otherLead.getId()))
                .thenReturn(Optional.of(otherLeadMembership));

        // Act
        LeadManagementNotAllowedException exception = assertThrows(
                LeadManagementNotAllowedException.class,
                () -> workspaceRemovalService.requestRemoval(
                        workspace.getId(),
                        otherLead.getId(),
                        lead
                )
        );

        // Assert
        assertEquals("A team lead cannot be removed by another lead", exception.getMessage());
    }

    @Test
    void rejectsApprovalForResolvedRequest() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User target = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceRemovalRequest request = WorkspaceRemovalRequest.create(workspace, target, lead, 2);
        request.setId(UUID.randomUUID());
        request.resolve(RemovalRequestStatus.REJECTED);

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(removalRequestRepository.findInWorkspaceForUpdate(request.getId(), workspace.getId()))
                .thenReturn(Optional.of(request));

        // Act
        RemovalRequestResolvedException exception = assertThrows(
                RemovalRequestResolvedException.class,
                () -> workspaceRemovalService.approve(workspace.getId(), request.getId(), lead)
        );

        // Assert
        assertEquals(
                "Removal request " + request.getId() + " has already been resolved",
                exception.getMessage()
        );
    }

    @Test
    void rejectsRemovalRequest() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User target = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceRemovalRequest request = WorkspaceRemovalRequest.create(workspace, target, lead, 2);
        request.setId(UUID.randomUUID());
        request.setCreatedAt(Instant.now());
        WorkspaceRemovalApproval rejection = WorkspaceRemovalApproval.create(
                request,
                lead,
                RemovalDecision.REJECTED
        );
        rejection.setDecidedAt(Instant.now());

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(removalRequestRepository.findInWorkspaceForUpdate(request.getId(), workspace.getId()))
                .thenReturn(Optional.of(request));
        when(removalApprovalRepository.existsByIdRequestIdAndIdUserId(
                request.getId(),
                lead.getId()
        )).thenReturn(false);
        when(removalApprovalRepository.saveAndFlush(any(WorkspaceRemovalApproval.class)))
                .thenReturn(rejection);
        when(removalRequestRepository.saveAndFlush(request)).thenReturn(request);
        when(removalApprovalRepository.findByIdRequestIdOrderByDecidedAtAsc(request.getId()))
                .thenReturn(List.of(rejection));

        // Act
        WorkspaceRemovalRequestResponse response = workspaceRemovalService.reject(
                workspace.getId(),
                request.getId(),
                lead
        );

        // Assert
        assertEquals(RemovalRequestStatus.REJECTED, response.status());
        assertNotNull(response.resolvedAt());
    }

    @Test
    void listsRequestsForTeamLead() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(removalRequestRepository.findAllInWorkspace(workspace.getId())).thenReturn(List.of());

        // Act
        List<WorkspaceRemovalRequestResponse> response = workspaceRemovalService.listRequests(
                workspace.getId(),
                lead
        );

        // Assert
        assertTrue(response.isEmpty());
    }

    @Test
    void nonTeamLeadCannotListRequests() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User member = user("Alan Turing", "alan@example.com");
        WorkspaceMember membership = member(workspace, member, WorkspaceRole.BACKEND_DEVELOPER);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), member.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        WorkspaceAccessDeniedException exception = assertThrows(
                WorkspaceAccessDeniedException.class,
                () -> workspaceRemovalService.listRequests(workspace.getId(), member)
        );

        // Assert
        assertEquals("Only a team lead of this workspace can perform this action", exception.getMessage());
    }

    @Test
    void rejectsAlreadyRecordedApproval() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User target = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceRemovalRequest request = WorkspaceRemovalRequest.create(workspace, target, lead, 2);
        request.setId(UUID.randomUUID());

        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(removalRequestRepository.findInWorkspaceForUpdate(request.getId(), workspace.getId()))
                .thenReturn(Optional.of(request));
        when(removalApprovalRepository.existsByIdRequestIdAndIdUserId(
                request.getId(),
                lead.getId()
        )).thenReturn(true);

        // Act
        ApprovalAlreadyRecordedException exception = assertThrows(
                ApprovalAlreadyRecordedException.class,
                () -> workspaceRemovalService.approve(workspace.getId(), request.getId(), lead)
        );

        // Assert
        assertEquals(
                "You have already voted on removal request " + request.getId(),
                exception.getMessage()
        );
    }

    private User user(String name, String email) {
        User user = User.create(name, email, "password-hash");
        user.setId(UUID.randomUUID());
        return user;
    }

    private Workspace workspace(User owner) {
        Workspace workspace = Workspace.create("Alpha", "Original description", null, owner);
        workspace.setId(UUID.randomUUID());
        workspace.setCreatedAt(Instant.now());
        workspace.setUpdatedAt(Instant.now());
        workspace.setLastActivityAt(Instant.now());
        return workspace;
    }

    private WorkspaceMember member(Workspace workspace, User user, WorkspaceRole role) {
        WorkspaceMember member = WorkspaceMember.create(workspace, user, role);
        member.setJoinedAt(Instant.now());
        return member;
    }
}
