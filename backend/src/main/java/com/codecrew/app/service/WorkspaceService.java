package com.codecrew.app.service;

import com.codecrew.app.dto.workspacemember.request.AddMemberRequest;
import com.codecrew.app.dto.workspace.request.CreateWorkspaceRequest;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.workspacemember.request.UpdateMemberRoleRequest;
import com.codecrew.app.dto.workspace.request.UpdateWorkspaceRequest;
import com.codecrew.app.dto.workspacemember.response.WorkspaceMemberResponse;
import com.codecrew.app.dto.workspace.response.WorkspaceResponse;
import com.codecrew.app.dto.workspace.response.WorkspaceSummaryResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.WorkspaceStatus;

import java.util.List;
import java.util.UUID;

public interface WorkspaceService {

    WorkspaceResponse create(CreateWorkspaceRequest request, User currentUser);

    PageResponse<WorkspaceSummaryResponse> list(
            UUID userId,
            WorkspaceStatus status,
            int page,
            int size
    );

    List<WorkspaceSummaryResponse> explore(WorkspaceStatus status);

    WorkspaceResponse get(UUID workspaceId, User currentUser);

    WorkspaceResponse update(UUID workspaceId, UpdateWorkspaceRequest request, User currentUser);

    void delete(UUID workspaceId, User currentUser);

    WorkspaceResponse transferOwnership(UUID workspaceId, UUID newOwnerId, User currentUser);

    void recordActivity(UUID workspaceId, User currentUser);

    List<WorkspaceMemberResponse> listMembers(UUID workspaceId, User currentUser);

    Integer howManyWorkspacesForThisApplicant(User applicant);

    WorkspaceMemberResponse addMember(UUID workspaceId, AddMemberRequest request, User currentUser);

    WorkspaceMemberResponse updateMemberRole(
            UUID workspaceId,
            UUID userId,
            UpdateMemberRoleRequest request,
            User currentUser
    );

    void removeMember(UUID workspaceId, UUID userId, User currentUser);
}
