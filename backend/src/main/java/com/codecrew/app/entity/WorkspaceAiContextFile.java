package com.codecrew.app.entity;

import jakarta.persistence.Column;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapsId;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

/**
 * A repository file the crew pinned into the Crew AI context for this workspace.
 */
@Entity
@Getter
@Setter
@Table(name = "workspace_ai_context_files", schema = "workspace")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkspaceAiContextFile {

    @EmbeddedId
    private WorkspaceAiContextFileId id;

    @MapsId("workspaceId")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "workspace_id", nullable = false, updatable = false)
    private WorkspaceRepositoryLink repository;

    @Column(name = "sha", nullable = false, length = 64)
    private String sha;

    @Column(name = "size_bytes", nullable = false)
    private int sizeBytes;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "added_by", nullable = false, updatable = false)
    private User addedBy;

    @CreationTimestamp
    @Column(name = "added_at", nullable = false, updatable = false)
    private Instant addedAt;

    public static WorkspaceAiContextFile create(
            WorkspaceRepositoryLink repository,
            String path,
            String sha,
            int sizeBytes,
            User addedBy
    ) {
        WorkspaceAiContextFile file = new WorkspaceAiContextFile();
        file.id = new WorkspaceAiContextFileId(repository.getWorkspaceId(), path);
        file.repository = repository;
        file.sha = sha;
        file.sizeBytes = sizeBytes;
        file.addedBy = addedBy;
        return file;
    }

    public String path() {
        return id.getPath();
    }
}
