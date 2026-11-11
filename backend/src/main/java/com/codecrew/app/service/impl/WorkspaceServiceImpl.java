package com.codecrew.app.service.impl;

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
import com.codecrew.app.exception.LastTeamLeadException;
import com.codecrew.app.exception.LeadManagementNotAllowedException;
import com.codecrew.app.exception.OwnershipTargetNotEligibleException;
import com.codecrew.app.exception.OwnershipTransferRequiredException;
import com.codecrew.app.exception.RemovalApprovalRequiredException;
import com.codecrew.app.exception.UserNotFoundException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.exception.WorkspaceDeletionBlockedException;
import com.codecrew.app.exception.WorkspaceMemberAlreadyExistsException;
import com.codecrew.app.exception.WorkspaceMemberLimitExceededException;
import com.codecrew.app.exception.WorkspaceMemberNotFoundException;
import com.codecrew.app.exception.WorkspaceNotFoundException;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.WorkspaceService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkspaceServiceImpl implements WorkspaceService {

    static final int MAX_MEMBERS = 5;
    static final int MAX_PAGE_SIZE = 100;
    static final Duration DELETION_MIN_AGE = Duration.ofDays(21);
    static final Duration ACTIVITY_WINDOW = Duration.ofDays(3);

    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final UserRepository userRepository;

    @Override
    @Transactional
    public WorkspaceResponse create(CreateWorkspaceRequest request, User currentUser) {
        User creator = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new UserNotFoundException(currentUser.getId()));

        Workspace workspace = Workspace.create(
                request.title().trim(),
                request.description().trim(),
                request.dueDate(),
                creator
        );
        workspaceRepository.saveAndFlush(workspace);

        WorkspaceMember lead = WorkspaceMember.create(workspace, creator, WorkspaceRole.TEAM_LEAD);
        workspaceMemberRepository.saveAndFlush(lead);

        return WorkspaceResponse.from(workspace, List.of(lead));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<WorkspaceSummaryResponse> list(
            UUID userId,
            WorkspaceStatus status,
            int page,
            int size
    ) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);

        Page<Workspace> workspaces = workspaceRepository.findForMember(
                userId,
                status,
                PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "createdAt"))
        );

        return PageResponse.from(workspaces.map(WorkspaceSummaryResponse::from));
    }

    @Override
    @Transactional(readOnly = true)
    public List<WorkspaceSummaryResponse> explore(WorkspaceStatus status) {
        return workspaceRepository.findForExplore(status).stream()
                .map(WorkspaceSummaryResponse::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public WorkspaceResponse get(UUID workspaceId, User currentUser) {
        Workspace workspace = requireWorkspace(workspaceId);
        requireMember(workspaceId, currentUser.getId());

        return WorkspaceResponse.from(workspace, membersOf(workspaceId));
    }

    @Override
    public Integer howManyWorkspacesForThisApplicant(User applicant) {
        return Math.toIntExact(
                workspaceRepository.countForMember(applicant.getId(), null)
        );
    }

    @Override
    @Transactional
    public WorkspaceResponse update(UUID workspaceId, UpdateWorkspaceRequest request, User currentUser) {
        Workspace workspace = requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        if (request.title() != null) {
            workspace.setTitle(request.title().trim());
        }
        if (request.description() != null) {
            workspace.setDescription(request.description().trim());
        }
        if (request.dueDate() != null) {
            workspace.setDueDate(request.dueDate());
        }
        if (request.status() != null) {
            workspace.setStatus(request.status());
        }

        workspaceRepository.saveAndFlush(workspace);

        return WorkspaceResponse.from(workspace, membersOf(workspaceId));
    }

    @Override
    @Transactional
    public void delete(UUID workspaceId, User currentUser) {
        Workspace workspace = requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        if (deletionBlocked(workspace)) {
            throw new WorkspaceDeletionBlockedException();
        }

        workspaceMemberRepository.deleteAll(membersOf(workspaceId));
        workspaceRepository.delete(workspace);
    }

    @Override
    @Transactional(readOnly = true)
    public List<WorkspaceMemberResponse> listMembers(UUID workspaceId, User currentUser) {
        requireWorkspace(workspaceId);
        requireMember(workspaceId, currentUser.getId());

        return membersOf(workspaceId).stream()
                .map(WorkspaceMemberResponse::from)
                .toList();
    }

    @Override
    @Transactional
    public WorkspaceMemberResponse addMember(UUID workspaceId, AddMemberRequest request, User currentUser) {
        requireTeamLead(workspaceId, currentUser.getId());

        Workspace workspace = workspaceRepository.findByIdForUpdate(workspaceId)
                .orElseThrow(() -> new WorkspaceNotFoundException(workspaceId));

        if (workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, request.userId())) {
            throw new WorkspaceMemberAlreadyExistsException(request.userId());
        }
        if (workspaceMemberRepository.countByIdWorkspaceId(workspaceId) >= MAX_MEMBERS) {
            throw new WorkspaceMemberLimitExceededException();
        }

        User user = userRepository.findById(request.userId())
                .orElseThrow(() -> new UserNotFoundException(request.userId()));

        WorkspaceMember member = WorkspaceMember.create(workspace, user, request.role());
        workspaceMemberRepository.saveAndFlush(member);

        return WorkspaceMemberResponse.from(member);
    }

    @Override
    @Transactional
    public WorkspaceMemberResponse updateMemberRole(
            UUID workspaceId,
            UUID userId,
            UpdateMemberRoleRequest request,
            User currentUser
    ) {
        Workspace workspace = requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        WorkspaceMember member = requireTargetMember(workspaceId, userId);

        if (member.getRole() == request.role()) {
            return WorkspaceMemberResponse.from(member);
        }

        boolean self = userId.equals(currentUser.getId());

        if (member.getRole() == WorkspaceRole.TEAM_LEAD && !self) {
            throw new LeadManagementNotAllowedException(
                    "A team lead cannot change another team lead's role");
        }
        if (self && isOwner(workspace, userId)) {
            throw new OwnershipTransferRequiredException();
        }
        if (member.getRole() == WorkspaceRole.TEAM_LEAD
                && request.role() != WorkspaceRole.TEAM_LEAD
                && countTeamLeads(workspaceId) <= 1) {
            throw new LastTeamLeadException();
        }

        member.setRole(request.role());
        workspaceMemberRepository.saveAndFlush(member);

        return WorkspaceMemberResponse.from(member);
    }

    @Override
    @Transactional
    public void removeMember(UUID workspaceId, UUID userId, User currentUser) {
        Workspace workspace = requireWorkspace(workspaceId);
        boolean self = userId.equals(currentUser.getId());

        if (self) {
            WorkspaceMember membership = requireTargetMember(workspaceId, userId);

            if (isOwner(workspace, userId)) {
                throw new OwnershipTransferRequiredException();
            }

            workspaceMemberRepository.delete(membership);
            return;
        }

        requireTeamLead(workspaceId, currentUser.getId());
        WorkspaceMember target = requireTargetMember(workspaceId, userId);

        if (target.getRole() == WorkspaceRole.TEAM_LEAD) {
            throw new LeadManagementNotAllowedException("A team lead cannot remove another team lead");
        }
        if (countTeamLeads(workspaceId) >= 2) {
            throw new RemovalApprovalRequiredException();
        }

        workspaceMemberRepository.delete(target);
    }

    @Override
    @Transactional
    public WorkspaceResponse transferOwnership(UUID workspaceId, UUID newOwnerId, User currentUser) {
        Workspace workspace = requireWorkspace(workspaceId);

        if (!isOwner(workspace, currentUser.getId())) {
            throw new WorkspaceAccessDeniedException("Only the workspace owner can transfer ownership");
        }
        if (newOwnerId.equals(currentUser.getId())) {
            throw new OwnershipTargetNotEligibleException("You already own this workspace");
        }

        WorkspaceMember target = requireTargetMember(workspaceId, newOwnerId);

        if (target.getRole() != WorkspaceRole.TEAM_LEAD) {
            target.setRole(WorkspaceRole.TEAM_LEAD);
            workspaceMemberRepository.saveAndFlush(target);
        }

        workspace.setOwner(target.getUser());
        workspaceRepository.saveAndFlush(workspace);

        return WorkspaceResponse.from(workspace, membersOf(workspaceId));
    }

    @Override
    @Transactional
    public void recordActivity(UUID workspaceId, User currentUser) {
        Workspace workspace = requireWorkspace(workspaceId);
        requireMember(workspaceId, currentUser.getId());

        workspace.setLastActivityAt(Instant.now());
        workspaceRepository.saveAndFlush(workspace);
    }

    private boolean deletionBlocked(Workspace workspace) {
        Instant now = Instant.now();
        boolean mature = workspace.getCreatedAt() != null
                && !workspace.getCreatedAt().isAfter(now.minus(DELETION_MIN_AGE));
        boolean active = workspace.getStatus() == WorkspaceStatus.ACTIVE;
        boolean recentActivity = workspace.getLastActivityAt() != null
                && !workspace.getLastActivityAt().isBefore(now.minus(ACTIVITY_WINDOW));

        return mature && active && recentActivity;
    }

    private boolean isOwner(Workspace workspace, UUID userId) {
        return workspace.getOwner() != null && workspace.getOwner().getId().equals(userId);
    }

    private Workspace requireWorkspace(UUID workspaceId) {
        return workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new WorkspaceNotFoundException(workspaceId));
    }

    private WorkspaceMember requireMember(UUID workspaceId, UUID userId) {
        return workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspaceId, userId)
                .orElseThrow(() -> new WorkspaceNotFoundException(workspaceId));
    }

    private WorkspaceMember requireTargetMember(UUID workspaceId, UUID userId) {
        return workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspaceId, userId)
                .orElseThrow(() -> new WorkspaceMemberNotFoundException(workspaceId, userId));
    }

    private WorkspaceMember requireTeamLead(UUID workspaceId, UUID userId) {
        WorkspaceMember member = requireMember(workspaceId, userId);

        if (member.getRole() != WorkspaceRole.TEAM_LEAD) {
            throw new WorkspaceAccessDeniedException();
        }

        return member;
    }

    private List<WorkspaceMember> membersOf(UUID workspaceId) {
        return workspaceMemberRepository.findByIdWorkspaceIdOrderByJoinedAtAsc(workspaceId);
    }

    private long countTeamLeads(UUID workspaceId) {
        return workspaceMemberRepository.countByIdWorkspaceIdAndRole(
                workspaceId,
                WorkspaceRole.TEAM_LEAD
        );
    }
}
