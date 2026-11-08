package com.codecrew.app.dto.workspace.response;

import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceStatus;

import java.time.Instant;
import java.util.UUID;

public record WorkspaceSummaryResponse(
        UUID id,
        String title,
        String description,
        Instant dueDate,
        WorkspaceStatus status,
        Instant createdAt,
        Instant updatedAt
) {

    public static WorkspaceSummaryResponse from(Workspace workspace) {
        return new WorkspaceSummaryResponse(
                workspace.getId(),
                workspace.getTitle(),
                workspace.getDescription(),
                workspace.getDueDate(),
                workspace.getStatus(),
                workspace.getCreatedAt(),
                workspace.getUpdatedAt()
        );
    }
}
