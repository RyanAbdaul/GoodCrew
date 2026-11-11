package com.codecrew.app.service;

import com.codecrew.app.dto.workspacemember.request.AddMemberRequest;
import com.codecrew.app.dto.workspace.request.CreateWorkspaceRequest;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.workspacemember.request.UpdateMemberRoleRequest;
import com.codecrew.app.dto.workspace.request.UpdateWorkspaceRequest;
import com.codecrew.app.dto.workspacemember.response.WorkspaceMemberResponse;
import com.codecrew.app.dto.workspace.response.WorkspaceResponse;
import com.codecrew.app.dto.workspace.response.WorkspaceSummaryResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.entity.WorkspaceStatus;
import com.codecrew.app.exception.LeadManagementNotAllowedException;
import com.codecrew.app.exception.OwnershipTransferRequiredException;
import com.codecrew.app.exception.RemovalApprovalRequiredException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.exception.WorkspaceDeletionBlockedException;
import com.codecrew.app.exception.WorkspaceMemberAlreadyExistsException;
import com.codecrew.app.exception.WorkspaceMemberLimitExceededException;
import com.codecrew.app.exception.WorkspaceNotFoundException;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.impl.WorkspaceServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WorkspaceServiceImplTest {

    @Mock
    private WorkspaceRepository workspaceRepository;

    @Mock
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private WorkspaceServiceImpl workspaceService;

    @Test
    void createsWorkspaceAndAddsCreatorAsTeamLead() {
        // Arrange
        User creator = user("Ada Lovelace", "ada@example.com");
        when(userRepository.findById(creator.getId())).thenReturn(Optional.of(creator));
        when(workspaceRepository.saveAndFlush(any(Workspace.class))).thenAnswer(invocation -> {
            Workspace saved = invocation.getArgument(0);
            saved.setId(UUID.randomUUID());
            saved.setCreatedAt(Instant.now());
            saved.setUpdatedAt(Instant.now());
            return saved;
        });
        when(workspaceMemberRepository.saveAndFlush(any(WorkspaceMember.class))).thenAnswer(invocation -> {
            WorkspaceMember saved = invocation.getArgument(0);
            saved.setJoinedAt(Instant.now());
            return saved;
        });

        // Act
        WorkspaceResponse response = workspaceService.create(
                new CreateWorkspaceRequest("  Alpha  ", "  Project description  ", null),
                creator
        );

        // Assert
        assertEquals("Alpha", response.title());
        assertEquals("Project description", response.description());
        assertEquals(WorkspaceStatus.PENDING, response.status());
        assertEquals(creator.getId(), response.ownerId());
        assertEquals(1, response.members().size());
        assertEquals(WorkspaceRole.TEAM_LEAD, response.members().getFirst().role());
        assertEquals(creator.getId(), response.members().getFirst().userId());
    }

    @Test
    void listsWorkspacesTheCurrentUserBelongsTo() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        UUID userId = owner.getId();
        Workspace workspace = workspace(owner);
        Page<Workspace> page = new PageImpl<>(List.of(workspace), PageRequest.of(0, 20), 1);
        when(workspaceRepository.findForMember(eq(userId), eq(WorkspaceStatus.ACTIVE), any(Pageable.class)))
                .thenReturn(page);

        // Act
        PageResponse<WorkspaceSummaryResponse> response = workspaceService.list(
                userId,
                WorkspaceStatus.ACTIVE,
                0,
                20
        );

        // Assert
        assertEquals(1, response.content().size());
        assertEquals(workspace.getId(), response.content().getFirst().id());
        assertEquals(1, response.totalElements());
    }

    @Test
    void exploresWorkspacesFilteredByStatus() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        when(workspaceRepository.findForExplore(WorkspaceStatus.ACTIVE))
                .thenReturn(List.of(workspace));

        // Act
        List<WorkspaceSummaryResponse> response = workspaceService.explore(WorkspaceStatus.ACTIVE);

        // Assert
        assertEquals(1, response.size());
        assertEquals(workspace.getId(), response.getFirst().id());
    }

    @Test
    void exploresAllWorkspacesWhenStatusIsOmitted() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        when(workspaceRepository.findForExplore(null)).thenReturn(List.of(workspace));

        // Act
        List<WorkspaceSummaryResponse> response = workspaceService.explore(null);

        // Assert
        assertEquals(1, response.size());
        assertEquals(workspace.getId(), response.getFirst().id());
    }

    @Test
    void hidesWorkspaceFromNonMember() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User outsider = user("Grace Hopper", "grace@example.com");
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), outsider.getId()))
                .thenReturn(Optional.empty());

        // Act
        WorkspaceNotFoundException exception = assertThrows(
                WorkspaceNotFoundException.class,
                () -> workspaceService.get(workspace.getId(), outsider)
        );

        // Assert
        assertEquals("Workspace " + workspace.getId() + " was not found", exception.getMessage());
    }

    @Test
    void rejectsUpdateFromNonTeamLeadMember() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User developer = user("Alan Turing", "alan@example.com");
        WorkspaceMember membership = member(workspace, developer, WorkspaceRole.BACKEND_DEVELOPER);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), developer.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        WorkspaceAccessDeniedException exception = assertThrows(
                WorkspaceAccessDeniedException.class,
                () -> workspaceService.update(
                        workspace.getId(),
                        new UpdateWorkspaceRequest("New title", null, null, null),
                        developer
                )
        );

        // Assert
        assertEquals("Only a team lead of this workspace can perform this action", exception.getMessage());
    }

    @Test
    void updatesWorkspaceWhenCurrentUserIsTeamLead() {
        // Arrange
        User lead = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(lead);
        WorkspaceMember membership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(membership));
        when(workspaceRepository.saveAndFlush(workspace)).thenReturn(workspace);
        when(workspaceMemberRepository.findByIdWorkspaceIdOrderByJoinedAtAsc(workspace.getId()))
                .thenReturn(List.of(membership));

        // Act
        WorkspaceResponse response = workspaceService.update(
                workspace.getId(),
                new UpdateWorkspaceRequest("New title", null, null, WorkspaceStatus.ACTIVE),
                lead
        );

        // Assert
        assertEquals("New title", response.title());
        assertEquals("Original description", response.description());
        assertEquals(WorkspaceStatus.ACTIVE, response.status());
    }

    @Test
    void deletesWorkspaceWhenGuardDoesNotApply() {
        // Arrange
        User lead = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(lead);
        WorkspaceMember membership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        workspaceService.delete(workspace.getId(), lead);

        // Assert
        verify(workspaceRepository).delete(workspace);
    }

    @Test
    void blocksDeletionOfMatureActiveWorkspaceWithRecentActivity() {
        // Arrange
        User lead = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(lead);
        workspace.setStatus(WorkspaceStatus.ACTIVE);
        workspace.setCreatedAt(Instant.now().minus(Duration.ofDays(22)));
        workspace.setLastActivityAt(Instant.now().minus(Duration.ofDays(1)));
        WorkspaceMember membership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        WorkspaceDeletionBlockedException exception = assertThrows(
                WorkspaceDeletionBlockedException.class,
                () -> workspaceService.delete(workspace.getId(), lead)
        );

        // Assert
        assertTrue(exception.getMessage().contains("21 days"));
        verify(workspaceRepository, never()).delete(any(Workspace.class));
    }

    @Test
    void allowsDeletionWhenActivityIsStale() {
        // Arrange
        User lead = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(lead);
        workspace.setStatus(WorkspaceStatus.ACTIVE);
        workspace.setCreatedAt(Instant.now().minus(Duration.ofDays(22)));
        workspace.setLastActivityAt(Instant.now().minus(Duration.ofDays(5)));
        WorkspaceMember membership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        workspaceService.delete(workspace.getId(), lead);

        // Assert
        verify(workspaceRepository).delete(workspace);
    }

    @Test
    void allowsDeletionWhenWorkspaceIsYoung() {
        // Arrange
        User lead = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(lead);
        workspace.setStatus(WorkspaceStatus.ACTIVE);
        WorkspaceMember membership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        workspaceService.delete(workspace.getId(), lead);

        // Assert
        verify(workspaceRepository).delete(workspace);
    }

    @Test
    void addsMemberWhenWorkspaceHasCapacity() {
        // Arrange
        User lead = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(lead);
        User newMember = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(workspaceRepository.findByIdForUpdate(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspace.getId(), newMember.getId()))
                .thenReturn(false);
        when(workspaceMemberRepository.countByIdWorkspaceId(workspace.getId())).thenReturn(1L);
        when(userRepository.findById(newMember.getId())).thenReturn(Optional.of(newMember));
        when(workspaceMemberRepository.saveAndFlush(any(WorkspaceMember.class))).thenAnswer(invocation -> {
            WorkspaceMember saved = invocation.getArgument(0);
            saved.setJoinedAt(Instant.now());
            return saved;
        });

        // Act
        WorkspaceMemberResponse response = workspaceService.addMember(
                workspace.getId(),
                new AddMemberRequest(newMember.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                lead
        );

        // Assert
        assertEquals(newMember.getId(), response.userId());
        assertEquals("Alan Turing", response.name());
        assertEquals(WorkspaceRole.BACKEND_DEVELOPER, response.role());
    }

    @Test
    void rejectsDuplicateMember() {
        // Arrange
        User lead = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(lead);
        User existingMember = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(workspaceRepository.findByIdForUpdate(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspace.getId(), existingMember.getId()))
                .thenReturn(true);

        // Act
        WorkspaceMemberAlreadyExistsException exception = assertThrows(
                WorkspaceMemberAlreadyExistsException.class,
                () -> workspaceService.addMember(
                        workspace.getId(),
                        new AddMemberRequest(existingMember.getId(), WorkspaceRole.QA_ENGINEER),
                        lead
                )
        );

        // Assert
        assertEquals(
                "User " + existingMember.getId() + " is already a member of this workspace",
                exception.getMessage()
        );
    }

    @Test
    void rejectsSixthMember() {
        // Arrange
        User lead = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(lead);
        UUID newUserId = UUID.randomUUID();
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(workspaceRepository.findByIdForUpdate(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspace.getId(), newUserId))
                .thenReturn(false);
        when(workspaceMemberRepository.countByIdWorkspaceId(workspace.getId())).thenReturn(5L);

        // Act
        WorkspaceMemberLimitExceededException exception = assertThrows(
                WorkspaceMemberLimitExceededException.class,
                () -> workspaceService.addMember(
                        workspace.getId(),
                        new AddMemberRequest(newUserId, WorkspaceRole.OTHER),
                        lead
                )
        );

        // Assert
        assertEquals("A workspace can have at most 5 members", exception.getMessage());
    }

    @Test
    void memberCanRemoveThemselves() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User member = user("Alan Turing", "alan@example.com");
        WorkspaceMember membership = member(workspace, member, WorkspaceRole.BACKEND_DEVELOPER);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), member.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        workspaceService.removeMember(workspace.getId(), member.getId(), member);

        // Assert
        verify(workspaceMemberRepository).delete(membership);
    }

    @Test
    void memberCannotRemoveAnotherMember() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User member = user("Alan Turing", "alan@example.com");
        WorkspaceMember membership = member(workspace, member, WorkspaceRole.BACKEND_DEVELOPER);
        UUID otherUserId = UUID.randomUUID();
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), member.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        WorkspaceAccessDeniedException exception = assertThrows(
                WorkspaceAccessDeniedException.class,
                () -> workspaceService.removeMember(workspace.getId(), otherUserId, member)
        );

        // Assert
        assertEquals("Only a team lead of this workspace can perform this action", exception.getMessage());
        verify(workspaceMemberRepository, never()).delete(any(WorkspaceMember.class));
    }

    @Test
    void teamLeadCannotRemoveAnotherTeamLead() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User otherLead = user("Alan Turing", "alan@example.com");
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
                () -> workspaceService.removeMember(workspace.getId(), otherLead.getId(), lead)
        );

        // Assert
        assertEquals("A team lead cannot remove another team lead", exception.getMessage());
        verify(workspaceMemberRepository, never()).delete(any(WorkspaceMember.class));
    }

    @Test
    void teamLeadCanRemoveRegularMemberWhenSoleLead() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User member = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, owner, WorkspaceRole.TEAM_LEAD);
        WorkspaceMember targetMembership = member(workspace, member, WorkspaceRole.BACKEND_DEVELOPER);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), owner.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), member.getId()))
                .thenReturn(Optional.of(targetMembership));
        when(workspaceMemberRepository.countByIdWorkspaceIdAndRole(
                workspace.getId(),
                WorkspaceRole.TEAM_LEAD
        )).thenReturn(1L);

        // Act
        workspaceService.removeMember(workspace.getId(), member.getId(), owner);

        // Assert
        verify(workspaceMemberRepository).delete(targetMembership);
    }

    @Test
    void requiresApprovalWhenMultipleLeadsExist() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User member = user("Alan Turing", "alan@example.com");
        WorkspaceMember leadMembership = member(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceMember targetMembership = member(workspace, member, WorkspaceRole.BACKEND_DEVELOPER);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), lead.getId()))
                .thenReturn(Optional.of(leadMembership));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), member.getId()))
                .thenReturn(Optional.of(targetMembership));
        when(workspaceMemberRepository.countByIdWorkspaceIdAndRole(
                workspace.getId(),
                WorkspaceRole.TEAM_LEAD
        )).thenReturn(2L);

        // Act
        RemovalApprovalRequiredException exception = assertThrows(
                RemovalApprovalRequiredException.class,
                () -> workspaceService.removeMember(workspace.getId(), member.getId(), lead)
        );

        // Assert
        assertEquals(
                "This workspace has multiple team leads, so member removal requires team lead approval",
                exception.getMessage()
        );
        verify(workspaceMemberRepository, never()).delete(any(WorkspaceMember.class));
    }

    @Test
    void ownerCannotLeaveWithoutTransferringOwnership() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        WorkspaceMember membership = member(workspace, owner, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), owner.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        OwnershipTransferRequiredException exception = assertThrows(
                OwnershipTransferRequiredException.class,
                () -> workspaceService.removeMember(workspace.getId(), owner.getId(), owner)
        );

        // Assert
        assertTrue(exception.getMessage().contains("transfer ownership"));
        verify(workspaceMemberRepository, never()).delete(any(WorkspaceMember.class));
    }

    @Test
    void ownerCannotDemoteThemselves() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        WorkspaceMember membership = member(workspace, owner, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), owner.getId()))
                .thenReturn(Optional.of(membership));

        // Act
        OwnershipTransferRequiredException exception = assertThrows(
                OwnershipTransferRequiredException.class,
                () -> workspaceService.updateMemberRole(
                        workspace.getId(),
                        owner.getId(),
                        new UpdateMemberRoleRequest(WorkspaceRole.FRONTEND_DEVELOPER),
                        owner
                )
        );

        // Assert
        assertTrue(exception.getMessage().contains("transfer ownership"));
    }

    @Test
    void leadCannotDemoteAnotherLead() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        User otherLead = user("Alan Turing", "alan@example.com");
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
                () -> workspaceService.updateMemberRole(
                        workspace.getId(),
                        otherLead.getId(),
                        new UpdateMemberRoleRequest(WorkspaceRole.BACKEND_DEVELOPER),
                        lead
                )
        );

        // Assert
        assertEquals("A team lead cannot change another team lead's role", exception.getMessage());
    }

    @Test
    void transfersOwnershipToMember() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User newOwner = user("Alan Turing", "alan@example.com");
        WorkspaceMember ownerMembership = member(workspace, owner, WorkspaceRole.TEAM_LEAD);
        WorkspaceMember newOwnerMembership = member(workspace, newOwner, WorkspaceRole.BACKEND_DEVELOPER);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), newOwner.getId()))
                .thenReturn(Optional.of(newOwnerMembership));
        when(workspaceMemberRepository.saveAndFlush(any(WorkspaceMember.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(workspaceRepository.saveAndFlush(workspace)).thenReturn(workspace);
        when(workspaceMemberRepository.findByIdWorkspaceIdOrderByJoinedAtAsc(workspace.getId()))
                .thenReturn(List.of(ownerMembership, newOwnerMembership));

        // Act
        WorkspaceResponse response = workspaceService.transferOwnership(
                workspace.getId(),
                newOwner.getId(),
                owner
        );

        // Assert
        assertEquals(newOwner.getId(), response.ownerId());
        assertEquals(WorkspaceRole.TEAM_LEAD, newOwnerMembership.getRole());
    }

    @Test
    void rejectsOwnershipTransferFromNonOwner() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User lead = user("Grace Hopper", "grace@example.com");
        UUID newOwnerId = UUID.randomUUID();
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));

        // Act
        WorkspaceAccessDeniedException exception = assertThrows(
                WorkspaceAccessDeniedException.class,
                () -> workspaceService.transferOwnership(workspace.getId(), newOwnerId, lead)
        );

        // Assert
        assertEquals("Only the workspace owner can transfer ownership", exception.getMessage());
    }

    @Test
    void recordsActivityForMember() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User member = user("Alan Turing", "alan@example.com");
        WorkspaceMember membership = member(workspace, member, WorkspaceRole.BACKEND_DEVELOPER);
        Instant previousActivity = Instant.now().minus(Duration.ofDays(10));
        workspace.setLastActivityAt(previousActivity);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), member.getId()))
                .thenReturn(Optional.of(membership));
        when(workspaceRepository.saveAndFlush(workspace)).thenReturn(workspace);

        // Act
        workspaceService.recordActivity(workspace.getId(), member);

        // Assert
        assertTrue(workspace.getLastActivityAt().isAfter(previousActivity));
    }

    @Test
    void hidesWorkspaceFromNonMemberWhenRecordingActivity() {
        // Arrange
        User owner = user("Ada Lovelace", "ada@example.com");
        Workspace workspace = workspace(owner);
        User outsider = user("Grace Hopper", "grace@example.com");
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), outsider.getId()))
                .thenReturn(Optional.empty());

        // Act
        WorkspaceNotFoundException exception = assertThrows(
                WorkspaceNotFoundException.class,
                () -> workspaceService.recordActivity(workspace.getId(), outsider)
        );

        // Assert
        assertEquals("Workspace " + workspace.getId() + " was not found", exception.getMessage());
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
