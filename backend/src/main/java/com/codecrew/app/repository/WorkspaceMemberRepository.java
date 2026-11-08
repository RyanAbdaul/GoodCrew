package com.codecrew.app.repository;

import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceMemberId;
import com.codecrew.app.entity.WorkspaceRole;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceMemberRepository extends JpaRepository<WorkspaceMember, WorkspaceMemberId> {

    Optional<WorkspaceMember> findByIdWorkspaceIdAndIdUserId(UUID workspaceId, UUID userId);

    boolean existsByIdWorkspaceIdAndIdUserId(UUID workspaceId, UUID userId);

    long countByIdWorkspaceId(UUID workspaceId);

    long countByIdWorkspaceIdAndRole(UUID workspaceId, WorkspaceRole role);

    @EntityGraph(attributePaths = "user")
    List<WorkspaceMember> findByIdWorkspaceIdOrderByJoinedAtAsc(UUID workspaceId);

}
