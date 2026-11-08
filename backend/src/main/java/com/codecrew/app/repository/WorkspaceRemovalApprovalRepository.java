package com.codecrew.app.repository;

import com.codecrew.app.entity.RemovalDecision;
import com.codecrew.app.entity.WorkspaceRemovalApproval;
import com.codecrew.app.entity.WorkspaceRemovalApprovalId;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WorkspaceRemovalApprovalRepository
        extends JpaRepository<WorkspaceRemovalApproval, WorkspaceRemovalApprovalId> {

    boolean existsByIdRequestIdAndIdUserId(UUID requestId, UUID userId);

    long countByIdRequestIdAndDecision(UUID requestId, RemovalDecision decision);

    @EntityGraph(attributePaths = "user")
    List<WorkspaceRemovalApproval> findByIdRequestIdOrderByDecidedAtAsc(UUID requestId);
}
