package com.codecrew.app.repository;

import com.codecrew.app.entity.WorkspaceAiContextFile;
import com.codecrew.app.entity.WorkspaceAiContextFileId;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface WorkspaceAiContextFileRepository
        extends JpaRepository<WorkspaceAiContextFile, WorkspaceAiContextFileId> {

    @EntityGraph(attributePaths = "addedBy")
    List<WorkspaceAiContextFile> findByIdWorkspaceIdOrderByIdPathAsc(UUID workspaceId);

    void deleteByIdWorkspaceId(UUID workspaceId);
}
