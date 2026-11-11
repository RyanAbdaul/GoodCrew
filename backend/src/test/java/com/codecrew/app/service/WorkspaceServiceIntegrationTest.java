package com.codecrew.app.service;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.dto.workspacemember.request.AddMemberRequest;
import com.codecrew.app.dto.workspace.request.CreateWorkspaceRequest;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.workspacemember.request.UpdateMemberRoleRequest;
import com.codecrew.app.dto.workspace.request.UpdateWorkspaceRequest;
import com.codecrew.app.dto.removal.response.WorkspaceRemovalRequestResponse;
import com.codecrew.app.dto.workspace.response.WorkspaceResponse;
import com.codecrew.app.dto.workspace.response.WorkspaceSummaryResponse;
import com.codecrew.app.entity.RemovalRequestStatus;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.entity.WorkspaceStatus;
import com.codecrew.app.exception.LeadManagementNotAllowedException;
import com.codecrew.app.exception.OwnershipTransferRequiredException;
import com.codecrew.app.exception.RemovalApprovalRequiredException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.exception.WorkspaceDeletionBlockedException;
import com.codecrew.app.exception.WorkspaceMemberLimitExceededException;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@Transactional
class WorkspaceServiceIntegrationTest {

    @Autowired
    private WorkspaceService workspaceService;

    @Autowired
    private WorkspaceRemovalService workspaceRemovalService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private EntityManager entityManager;

    @Test
    void createsWorkspaceWithUuidV7AndCreatorAsTeamLead() {
        // Arrange
        User creator = saveUser("Ada Lovelace");
        CreateWorkspaceRequest request = new CreateWorkspaceRequest(
                "Alpha",
                "A shared project workspace",
                null
        );

        // Act
        WorkspaceResponse response = workspaceService.create(request, creator);

        // Assert
        assertNotNull(response.id());
        assertEquals(7, response.id().version());
        assertEquals("Alpha", response.title());
        assertEquals(creator.getId(), response.ownerId());
        assertEquals(1, response.members().size());
        assertEquals(WorkspaceRole.TEAM_LEAD, response.members().getFirst().role());
        assertEquals(1, workspaceMemberRepository.countByIdWorkspaceId(response.id()));
    }

    @Test
    void enforcesFiveMemberLimit() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );

        for (int index = 0; index < 4; index++) {
            User member = saveUser("Member " + index);
            workspaceService.addMember(
                    workspace.id(),
                    new AddMemberRequest(member.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                    lead
            );
        }

        User sixth = saveUser("Sixth Member");

        // Act
        WorkspaceMemberLimitExceededException exception = assertThrows(
                WorkspaceMemberLimitExceededException.class,
                () -> workspaceService.addMember(
                        workspace.id(),
                        new AddMemberRequest(sixth.getId(), WorkspaceRole.OTHER),
                        lead
                )
        );

        // Assert
        assertEquals("A workspace can have at most 5 members", exception.getMessage());
        assertEquals(5, workspaceMemberRepository.countByIdWorkspaceId(workspace.id()));
    }

    @Test
    void ownerCannotDemoteThemselves() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );

        // Act
        OwnershipTransferRequiredException exception = assertThrows(
                OwnershipTransferRequiredException.class,
                () -> workspaceService.updateMemberRole(
                        workspace.id(),
                        lead.getId(),
                        new UpdateMemberRoleRequest(WorkspaceRole.FRONTEND_DEVELOPER),
                        lead
                )
        );

        // Assert
        assertTrue(exception.getMessage().contains("transfer ownership"));
    }

    @Test
    void deletesWorkspaceAndCascadesMembers() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        User member = saveUser("Alan Turing");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(member.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                lead
        );

        // Act
        workspaceService.delete(workspace.id(), lead);
        workspaceRepository.flush();

        // Assert
        assertTrue(workspaceRepository.findById(workspace.id()).isEmpty());
        assertEquals(0, workspaceMemberRepository.countByIdWorkspaceId(workspace.id()));
    }

    @Test
    void listsOnlyWorkspacesTheCurrentUserBelongsTo() {
        // Arrange
        User alice = saveUser("Alice");
        User bob = saveUser("Bob");
        WorkspaceResponse aliceWorkspace = workspaceService.create(
                new CreateWorkspaceRequest("Alice project", "Alice's workspace", null),
                alice
        );
        workspaceService.create(
                new CreateWorkspaceRequest("Bob project", "Bob's workspace", null),
                bob
        );

        // Act
        PageResponse<WorkspaceSummaryResponse> response = workspaceService.list(
                alice.getId(),
                null,
                0,
                20
        );

        // Assert
        assertEquals(1, response.totalElements());
        assertEquals(aliceWorkspace.id(), response.content().getFirst().id());
    }

    @Test
    void exploresWorkspacesFilteredByStatus() {
        // Arrange
        User owner = saveUser("Explore Owner");
        Workspace active = Workspace.create("Active Workspace", "Active explore test", null, owner);
        active.setStatus(WorkspaceStatus.ACTIVE);
        workspaceRepository.save(active);
        Workspace pending = Workspace.create("Pending Workspace", "Pending explore test", null, owner);
        workspaceRepository.save(pending);

        // Act
        List<WorkspaceSummaryResponse> response = workspaceService.explore(WorkspaceStatus.ACTIVE);

        // Assert
        assertEquals(1, response.size());
        assertEquals(active.getId(), response.getFirst().id());
    }

    @Test
    void memberCanRemoveThemselves() {        // Arrange
        User lead = saveUser("Ada Lovelace");
        User member = saveUser("Alan Turing");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(member.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                lead
        );

        // Act
        workspaceService.removeMember(workspace.id(), member.getId(), member);

        // Assert
        assertTrue(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.id(),
                member.getId()
        ).isEmpty());
        assertEquals(1, workspaceMemberRepository.countByIdWorkspaceId(workspace.id()));
    }

    @Test
    void memberCannotRemoveAnotherMember() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        User member = saveUser("Alan Turing");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(member.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                lead
        );

        // Act
        WorkspaceAccessDeniedException exception = assertThrows(
                WorkspaceAccessDeniedException.class,
                () -> workspaceService.removeMember(workspace.id(), lead.getId(), member)
        );

        // Assert
        assertEquals("Only a team lead of this workspace can perform this action", exception.getMessage());
        assertEquals(2, workspaceMemberRepository.countByIdWorkspaceId(workspace.id()));
    }

    @Test
    void teamLeadCannotRemoveAnotherTeamLead() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        User otherLead = saveUser("Grace Hopper");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(otherLead.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                lead
        );
        workspaceService.updateMemberRole(
                workspace.id(),
                otherLead.getId(),
                new UpdateMemberRoleRequest(WorkspaceRole.TEAM_LEAD),
                lead
        );

        // Act
        LeadManagementNotAllowedException exception = assertThrows(
                LeadManagementNotAllowedException.class,
                () -> workspaceService.removeMember(workspace.id(), otherLead.getId(), lead)
        );

        // Assert
        assertEquals("A team lead cannot remove another team lead", exception.getMessage());
        assertTrue(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.id(),
                otherLead.getId()
        ).isPresent());
    }

    @Test
    void teamLeadCanRemoveRegularMember() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        User member = saveUser("Alan Turing");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(member.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                lead
        );

        // Act
        workspaceService.removeMember(workspace.id(), member.getId(), lead);

        // Assert
        assertTrue(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.id(),
                member.getId()
        ).isEmpty());
    }

    @Test
    void multiLeadRemovalRequiresAllLeadApprovals() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        User otherLead = saveUser("Grace Hopper");
        User member = saveUser("Alan Turing");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(otherLead.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                lead
        );
        workspaceService.updateMemberRole(
                workspace.id(),
                otherLead.getId(),
                new UpdateMemberRoleRequest(WorkspaceRole.TEAM_LEAD),
                lead
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(member.getId(), WorkspaceRole.QA_ENGINEER),
                lead
        );

        // Act
        RemovalApprovalRequiredException directRemovalException = assertThrows(
                RemovalApprovalRequiredException.class,
                () -> workspaceService.removeMember(workspace.id(), member.getId(), lead)
        );
        WorkspaceRemovalRequestResponse request = workspaceRemovalService.requestRemoval(
                workspace.id(),
                member.getId(),
                lead
        );

        // Assert
        assertEquals(
                "This workspace has multiple team leads, so member removal requires team lead approval",
                directRemovalException.getMessage()
        );
        assertEquals(RemovalRequestStatus.PENDING, request.status());
        assertEquals(2, request.requiredApprovals());
        assertTrue(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.id(),
                member.getId()
        ).isPresent());

        // Act
        WorkspaceRemovalRequestResponse approved = workspaceRemovalService.approve(
                workspace.id(),
                request.id(),
                otherLead
        );

        // Assert
        assertEquals(RemovalRequestStatus.APPROVED, approved.status());
        assertTrue(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.id(),
                member.getId()
        ).isEmpty());
    }

    @Test
    void ownerCannotLeaveWithoutTransferringOwnership() {
        // Arrange
        User owner = saveUser("Ada Lovelace");
        User member = saveUser("Alan Turing");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                owner
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(member.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                owner
        );

        // Act
        OwnershipTransferRequiredException exception = assertThrows(
                OwnershipTransferRequiredException.class,
                () -> workspaceService.removeMember(workspace.id(), owner.getId(), owner)
        );

        // Assert
        assertTrue(exception.getMessage().contains("transfer ownership"));
        assertTrue(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.id(),
                owner.getId()
        ).isPresent());
    }

    @Test
    void ownerLeavesAfterTransferringOwnership() {
        // Arrange
        User owner = saveUser("Ada Lovelace");
        User newOwner = saveUser("Alan Turing");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                owner
        );
        workspaceService.addMember(
                workspace.id(),
                new AddMemberRequest(newOwner.getId(), WorkspaceRole.BACKEND_DEVELOPER),
                owner
        );

        // Act
        WorkspaceResponse transferred = workspaceService.transferOwnership(
                workspace.id(),
                newOwner.getId(),
                owner
        );
        workspaceService.removeMember(workspace.id(), owner.getId(), owner);

        // Assert
        assertEquals(newOwner.getId(), transferred.ownerId());
        assertTrue(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.id(),
                owner.getId()
        ).isEmpty());
        assertEquals(
                WorkspaceRole.TEAM_LEAD,
                workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                        workspace.id(),
                        newOwner.getId()
                ).orElseThrow().getRole()
        );
    }

    @Test
    void blocksDeletionOfMatureActiveWorkspaceWithRecentActivity() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        workspaceService.update(
                workspace.id(),
                new UpdateWorkspaceRequest(null, null, null, WorkspaceStatus.ACTIVE),
                lead
        );
        backdateWorkspace(workspace.id(), 22, 1);

        // Act
        WorkspaceDeletionBlockedException exception = assertThrows(
                WorkspaceDeletionBlockedException.class,
                () -> workspaceService.delete(workspace.id(), lead)
        );

        // Assert
        assertTrue(exception.getMessage().contains("21 days"));
        assertTrue(workspaceRepository.findById(workspace.id()).isPresent());
    }

    @Test
    void allowsDeletionWhenActivityIsStale() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        workspaceService.update(
                workspace.id(),
                new UpdateWorkspaceRequest(null, null, null, WorkspaceStatus.ACTIVE),
                lead
        );
        backdateWorkspace(workspace.id(), 22, 5);

        // Act
        workspaceService.delete(workspace.id(), lead);
        workspaceRepository.flush();

        // Assert
        assertFalse(workspaceRepository.findById(workspace.id()).isPresent());
    }

    @Test
    void recordsActivityForMember() {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        WorkspaceResponse workspace = workspaceService.create(
                new CreateWorkspaceRequest("Alpha", "A shared project workspace", null),
                lead
        );
        backdateLastActivity(workspace.id(), 10);

        // Act
        workspaceService.recordActivity(workspace.id(), lead);

        // Assert
        Instant lastActivityAt = workspaceRepository.findById(workspace.id()).orElseThrow()
                .getLastActivityAt();
        assertTrue(lastActivityAt.isAfter(Instant.now().minusSeconds(60)));
    }

    private void backdateWorkspace(UUID workspaceId, int ageInDays, int activityAgeInDays) {
        jdbcTemplate.update(
                """
                update workspace.workspaces
                set created_at = now() - make_interval(days => ?),
                    last_activity_at = now() - make_interval(days => ?)
                where workspace_id = ?
                """,
                ageInDays,
                activityAgeInDays,
                workspaceId
        );
        entityManager.flush();
        entityManager.clear();
    }

    private void backdateLastActivity(UUID workspaceId, int ageInDays) {
        jdbcTemplate.update(
                """
                update workspace.workspaces
                set last_activity_at = now() - make_interval(days => ?)
                where workspace_id = ?
                """,
                ageInDays,
                workspaceId
        );
        entityManager.flush();
        entityManager.clear();
    }

    private User saveUser(String name) {
        String email = name.toLowerCase().replace(" ", ".") + "-" + UUID.randomUUID() + "@example.com";
        return userRepository.save(User.create(name, email, "password-hash"));
    }
}
