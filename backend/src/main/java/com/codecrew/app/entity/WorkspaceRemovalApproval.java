package com.codecrew.app.entity;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Getter
@Setter
@Table(name = "workspace_member_removal_approvals", schema = "workspace")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkspaceRemovalApproval {

    @EmbeddedId
    private WorkspaceRemovalApprovalId id;

    @MapsId("requestId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "request_id", nullable = false, updatable = false)
    private WorkspaceRemovalRequest request;

    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "decision", nullable = false, length = 16)
    private RemovalDecision decision;

    @CreationTimestamp
    @Column(name = "decided_at", nullable = false, updatable = false)
    private Instant decidedAt;

    public static WorkspaceRemovalApproval create(
            WorkspaceRemovalRequest request,
            User user,
            RemovalDecision decision
    ) {
        WorkspaceRemovalApproval approval = new WorkspaceRemovalApproval();
        approval.id = new WorkspaceRemovalApprovalId(request.getId(), user.getId());
        approval.request = request;
        approval.user = user;
        approval.decision = decision;
        return approval;
    }
}
