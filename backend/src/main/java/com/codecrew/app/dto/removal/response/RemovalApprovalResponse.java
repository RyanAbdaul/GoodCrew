package com.codecrew.app.dto.removal.response;

import com.codecrew.app.entity.RemovalDecision;
import com.codecrew.app.entity.WorkspaceRemovalApproval;

import java.time.Instant;
import java.util.UUID;

public record RemovalApprovalResponse(
        UUID userId,
        String name,
        RemovalDecision decision,
        Instant decidedAt
) {

    public static RemovalApprovalResponse from(WorkspaceRemovalApproval approval) {
        return new RemovalApprovalResponse(
                approval.getUser().getId(),
                approval.getUser().getName(),
                approval.getDecision(),
                approval.getDecidedAt()
        );
    }
}
