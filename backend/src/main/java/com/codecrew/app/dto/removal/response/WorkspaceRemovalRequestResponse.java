package com.codecrew.app.dto.removal.response;

import com.codecrew.app.entity.RemovalDecision;
import com.codecrew.app.entity.RemovalRequestStatus;
import com.codecrew.app.entity.WorkspaceRemovalApproval;
import com.codecrew.app.entity.WorkspaceRemovalRequest;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record WorkspaceRemovalRequestResponse(
        UUID id,
        UUID workspaceId,
        UUID targetUserId,
        String targetName,
        UUID requestedById,
        String requestedByName,
        RemovalRequestStatus status,
        int requiredApprovals,
        long approvalCount,
        List<RemovalApprovalResponse> approvals,
        Instant createdAt,
        Instant resolvedAt
) {

    public static WorkspaceRemovalRequestResponse from(
            WorkspaceRemovalRequest request,
            List<WorkspaceRemovalApproval> approvals
    ) {
        long approvalCount = approvals.stream()
                .filter(approval -> approval.getDecision() == RemovalDecision.APPROVED)
                .count();

        return new WorkspaceRemovalRequestResponse(
                request.getId(),
                request.getWorkspace().getId(),
                request.getTargetUser().getId(),
                request.getTargetUser().getName(),
                request.getRequestedBy().getId(),
                request.getRequestedBy().getName(),
                request.getStatus(),
                request.getRequiredApprovals(),
                approvalCount,
                approvals.stream().map(RemovalApprovalResponse::from).toList(),
                request.getCreatedAt(),
                request.getResolvedAt()
        );
    }
}
