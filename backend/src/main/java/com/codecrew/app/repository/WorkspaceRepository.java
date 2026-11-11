package com.codecrew.app.repository;

import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceStatus;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceRepository extends JpaRepository<Workspace, UUID> {

    @Query("""
            select w from Workspace w
            where (:status is null or w.status = :status)
            order by w.createdAt desc
            """)
    List<Workspace> findForExplore(@Param("status") WorkspaceStatus status);

    @Query("""
            select w from Workspace w
            where exists (
                select 1 from WorkspaceMember m
                where m.workspace = w and m.user.id = :userId
            )
            and (:status is null or w.status = :status)
            """)
    Page<Workspace> findForMember(
            @Param("userId") UUID userId,
            @Param("status") WorkspaceStatus status,
            Pageable pageable
    );

    @Query("""
        select count(w) from Workspace w
        where exists (
            select 1 from WorkspaceMember m
            where m.workspace = w and m.user.id = :userId
        )
        and (:status is null or w.status = :status)
        """)
    long countForMember(
            @Param("userId") UUID userId,
            @Param("status") WorkspaceStatus status
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from Workspace w where w.id = :id")
    Optional<Workspace> findByIdForUpdate(@Param("id") UUID id);
}
