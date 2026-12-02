package com.codecrew.app.service;

import com.codecrew.app.dto.repository.request.LinkRepositoryRequest;
import com.codecrew.app.dto.repository.request.UpdateAiContextRequest;
import com.codecrew.app.dto.repository.response.AiContextResponse;
import com.codecrew.app.dto.repository.response.RepositoryFileResponse;
import com.codecrew.app.dto.repository.response.RepositoryResponse;
import com.codecrew.app.dto.repository.response.RepositoryTreeResponse;
import com.codecrew.app.entity.User;

import java.util.UUID;

public interface RepositoryService {

    RepositoryResponse get(UUID workspaceId, User currentUser);

    RepositoryResponse link(UUID workspaceId, LinkRepositoryRequest request, User currentUser);

    void unlink(UUID workspaceId, User currentUser);

    RepositoryTreeResponse tree(UUID workspaceId, String path, User currentUser);

    RepositoryFileResponse file(UUID workspaceId, String path, User currentUser);

    AiContextResponse aiContext(UUID workspaceId, User currentUser);

    AiContextResponse updateAiContext(
            UUID workspaceId,
            UpdateAiContextRequest request,
            User currentUser
    );

    /**
     * Repository context for Crew AI, or an empty string when the workspace has no repository or
     * GitHub cannot be reached. Never fails the chat: context is a bonus, not a dependency.
     */
    String aiContextFor(UUID workspaceId, User currentUser);
}
