package com.codecrew.app.repository;

import com.codecrew.app.entity.RemovalRequestStatus;
import com.codecrew.app.entity.WorkspaceRemovalRequest;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceRemovalRequestRepository extends JpaRepository<WorkspaceRemovalRequest, UUID> {

    @EntityGraph(attributePaths = {"targetUser", "requestedBy"})
    @Query("""
            select r from WorkspaceRemovalRequest r
            where r.id = :requestId and r.workspace.id = :workspaceId
            """)
    Optional<WorkspaceRemovalRequest> findInWorkspace(
            @Param("requestId") UUID requestId,
            @Param("workspaceId") UUID workspaceId
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(attributePaths = {"targetUser", "requestedBy"})
    @Query("""
            select r from WorkspaceRemovalRequest r
            where r.id = :requestId and r.workspace.id = :workspaceId
            """)
    Optional<WorkspaceRemovalRequest> findInWorkspaceForUpdate(
            @Param("requestId") UUID requestId,
            @Param("workspaceId") UUID workspaceId
    );

    @Query("""
            select count(r) > 0 from WorkspaceRemovalRequest r
            where r.workspace.id = :workspaceId
              and r.targetUser.id = :targetUserId
              and r.status = :status
            """)
    boolean existsInWorkspaceForTarget(
            @Param("workspaceId") UUID workspaceId,
            @Param("targetUserId") UUID targetUserId,
            @Param("status") RemovalRequestStatus status
    );

    @EntityGraph(attributePaths = {"targetUser", "requestedBy"})
    @Query("""
            select r from WorkspaceRemovalRequest r
            where r.workspace.id = :workspaceId
            order by r.createdAt desc
            """)
    List<WorkspaceRemovalRequest> findAllInWorkspace(@Param("workspaceId") UUID workspaceId);
}
