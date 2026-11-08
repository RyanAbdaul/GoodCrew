package com.codecrew.app.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UuidGenerator;

import java.time.Instant;
import java.util.UUID;

@Entity
@Getter
@Setter
@Table(name = "workspace_member_removal_requests", schema = "workspace")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkspaceRemovalRequest {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    @Column(name = "request_id", nullable = false, updatable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workspace_id", nullable = false, updatable = false)
    private Workspace workspace;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "target_user_id", nullable = false, updatable = false)
    private User targetUser;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "requested_by", nullable = false, updatable = false)
    private User requestedBy;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 32)
    private RemovalRequestStatus status;

    @Column(name = "required_approvals", nullable = false)
    private int requiredApprovals;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    public static WorkspaceRemovalRequest create(
            Workspace workspace,
            User targetUser,
            User requestedBy,
            int requiredApprovals
    ) {
        WorkspaceRemovalRequest request = new WorkspaceRemovalRequest();
        request.workspace = workspace;
        request.targetUser = targetUser;
        request.requestedBy = requestedBy;
        request.requiredApprovals = requiredApprovals;
        request.status = RemovalRequestStatus.PENDING;
        return request;
    }

    public void resolve(RemovalRequestStatus status) {
        this.status = status;
        this.resolvedAt = Instant.now();
    }
}
