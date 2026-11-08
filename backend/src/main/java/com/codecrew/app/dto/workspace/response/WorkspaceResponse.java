package com.codecrew.app.dto.workspace.response;

import com.codecrew.app.dto.workspacemember.response.WorkspaceMemberResponse;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record WorkspaceResponse(
        UUID id,
        String title,
        String description,
        Instant dueDate,
        UUID ownerId,
        Instant lastActivityAt,
        WorkspaceStatus status,
        Instant createdAt,
        Instant updatedAt,
        List<WorkspaceMemberResponse> members
) {

    public static WorkspaceResponse from(Workspace workspace, List<WorkspaceMember> members) {
        return new WorkspaceResponse(
                workspace.getId(),
                workspace.getTitle(),
                workspace.getDescription(),
                workspace.getDueDate(),
                workspace.getOwner().getId(),
                workspace.getLastActivityAt(),
                workspace.getStatus(),
                workspace.getCreatedAt(),
                workspace.getUpdatedAt(),
                members.stream()
                        .map(WorkspaceMemberResponse::from)
                        .toList()
        );
    }
}
