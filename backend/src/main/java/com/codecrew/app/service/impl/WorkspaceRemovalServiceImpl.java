package com.codecrew.app.service.impl;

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
import com.codecrew.app.exception.RemovalRequestNotFoundException;
import com.codecrew.app.exception.RemovalRequestResolvedException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.exception.WorkspaceMemberNotFoundException;
import com.codecrew.app.exception.WorkspaceNotFoundException;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRemovalApprovalRepository;
import com.codecrew.app.repository.WorkspaceRemovalRequestRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.WorkspaceRemovalService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class WorkspaceRemovalServiceImpl implements WorkspaceRemovalService {

    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final WorkspaceRemovalRequestRepository removalRequestRepository;
    private final WorkspaceRemovalApprovalRepository removalApprovalRepository;

    @Override
    @Transactional
    public WorkspaceRemovalRequestResponse requestRemoval(
            UUID workspaceId,
            UUID targetUserId,
            User currentUser
    ) {
        Workspace workspace = requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        WorkspaceMember target = requireTargetMember(workspaceId, targetUserId);

        if (target.getRole() == WorkspaceRole.TEAM_LEAD) {
            throw new LeadManagementNotAllowedException("A team lead cannot be removed by another lead");
        }
        if (removalRequestRepository.existsInWorkspaceForTarget(
                workspaceId,
                targetUserId,
                RemovalRequestStatus.PENDING
        )) {
            throw new DuplicateRemovalRequestException(targetUserId);
        }

        int requiredApprovals = (int) workspaceMemberRepository.countByIdWorkspaceIdAndRole(
                workspaceId,
                WorkspaceRole.TEAM_LEAD
        );

        WorkspaceRemovalRequest request = WorkspaceRemovalRequest.create(
                workspace,
                target.getUser(),
                currentUser,
                requiredApprovals
        );
        removalRequestRepository.saveAndFlush(request);

        removalApprovalRepository.saveAndFlush(
                WorkspaceRemovalApproval.create(request, currentUser, RemovalDecision.APPROVED)
        );

        if (requiredApprovals <= 1) {
            finalizeApproval(request);
        }

        return respond(request);
    }

    @Override
    @Transactional(readOnly = true)
    public List<WorkspaceRemovalRequestResponse> listRequests(UUID workspaceId, User currentUser) {
        requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        return removalRequestRepository.findAllInWorkspace(workspaceId).stream()
                .map(this::respond)
                .toList();
    }

    @Override
    @Transactional
    public WorkspaceRemovalRequestResponse approve(UUID workspaceId, UUID requestId, User currentUser) {
        requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        WorkspaceRemovalRequest request = requirePendingRequest(workspaceId, requestId);

        if (removalApprovalRepository.existsByIdRequestIdAndIdUserId(requestId, currentUser.getId())) {
            throw new ApprovalAlreadyRecordedException(requestId);
        }

        removalApprovalRepository.saveAndFlush(
                WorkspaceRemovalApproval.create(request, currentUser, RemovalDecision.APPROVED)
        );

        if (approvalCount(requestId) >= request.getRequiredApprovals()) {
            finalizeApproval(request);
        }

        return respond(request);
    }

    @Override
    @Transactional
    public WorkspaceRemovalRequestResponse reject(UUID workspaceId, UUID requestId, User currentUser) {
        requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        WorkspaceRemovalRequest request = requirePendingRequest(workspaceId, requestId);

        if (removalApprovalRepository.existsByIdRequestIdAndIdUserId(requestId, currentUser.getId())) {
            throw new ApprovalAlreadyRecordedException(requestId);
        }

        removalApprovalRepository.saveAndFlush(
                WorkspaceRemovalApproval.create(request, currentUser, RemovalDecision.REJECTED)
        );

        request.resolve(RemovalRequestStatus.REJECTED);
        removalRequestRepository.saveAndFlush(request);

        return respond(request);
    }

    private void finalizeApproval(WorkspaceRemovalRequest request) {
        WorkspaceMember target = workspaceMemberRepository
                .findByIdWorkspaceIdAndIdUserId(
                        request.getWorkspace().getId(),
                        request.getTargetUser().getId()
                )
                .orElse(null);

        if (target != null) {
            workspaceMemberRepository.delete(target);
        }

        request.resolve(RemovalRequestStatus.APPROVED);
        removalRequestRepository.saveAndFlush(request);
    }

    private WorkspaceRemovalRequestResponse respond(WorkspaceRemovalRequest request) {
        List<WorkspaceRemovalApproval> approvals =
                removalApprovalRepository.findByIdRequestIdOrderByDecidedAtAsc(request.getId());

        return WorkspaceRemovalRequestResponse.from(request, approvals);
    }

    private long approvalCount(UUID requestId) {
        return removalApprovalRepository.countByIdRequestIdAndDecision(
                requestId,
                RemovalDecision.APPROVED
        );
    }

    private WorkspaceRemovalRequest requirePendingRequest(UUID workspaceId, UUID requestId) {
        WorkspaceRemovalRequest request = removalRequestRepository
                .findInWorkspaceForUpdate(requestId, workspaceId)
                .orElseThrow(() -> new RemovalRequestNotFoundException(requestId));

        if (request.getStatus() != RemovalRequestStatus.PENDING) {
            throw new RemovalRequestResolvedException(requestId);
        }

        return request;
    }

    private Workspace requireWorkspace(UUID workspaceId) {
        return workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new WorkspaceNotFoundException(workspaceId));
    }

    private WorkspaceMember requireTargetMember(UUID workspaceId, UUID userId) {
        return workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspaceId, userId)
                .orElseThrow(() -> new WorkspaceMemberNotFoundException(workspaceId, userId));
    }

    private WorkspaceMember requireTeamLead(UUID workspaceId, UUID userId) {
        WorkspaceMember member = workspaceMemberRepository
                .findByIdWorkspaceIdAndIdUserId(workspaceId, userId)
                .orElseThrow(() -> new WorkspaceNotFoundException(workspaceId));

        if (member.getRole() != WorkspaceRole.TEAM_LEAD) {
            throw new WorkspaceAccessDeniedException();
        }

        return member;
    }
}
