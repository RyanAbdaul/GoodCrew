package com.codecrew.app.repository;

import com.codecrew.app.entity.WorkspaceRepositoryLink;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface WorkspaceRepositoryLinkRepository
        extends JpaRepository<WorkspaceRepositoryLink, UUID> {
}
