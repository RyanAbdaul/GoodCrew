package com.codecrew.app.service;

import com.codecrew.app.dto.removal.response.WorkspaceRemovalRequestResponse;
import com.codecrew.app.entity.User;

import java.util.List;
import java.util.UUID;

public interface WorkspaceRemovalService {

    WorkspaceRemovalRequestResponse requestRemoval(
            UUID workspaceId,
            UUID targetUserId,
            User currentUser
    );

    List<WorkspaceRemovalRequestResponse> listRequests(UUID workspaceId, User currentUser);

    WorkspaceRemovalRequestResponse approve(UUID workspaceId, UUID requestId, User currentUser);

    WorkspaceRemovalRequestResponse reject(UUID workspaceId, UUID requestId, User currentUser);
}
