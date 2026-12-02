package com.codecrew.app.dto.repository.response;

import com.codecrew.app.entity.WorkspaceRepositoryLink;

import java.time.Instant;
import java.util.UUID;

public record RepositoryResponse(
        UUID workspaceId,
        String provider,
        String owner,
        String name,
        String fullName,
        String htmlUrl,
        String defaultBranch,
        boolean privateRepository,
        Instant lastSyncedAt
) {

    public static RepositoryResponse from(WorkspaceRepositoryLink link) {
        return new RepositoryResponse(
                link.getWorkspaceId(),
                link.getProvider(),
                link.getOwner(),
                link.getName(),
                link.fullName(),
                link.getHtmlUrl(),
                link.getDefaultBranch(),
                link.isPrivateRepository(),
                link.getLastSyncedAt()
        );
    }
}
