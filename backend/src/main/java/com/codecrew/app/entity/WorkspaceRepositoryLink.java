package com.codecrew.app.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

/**
 * The single repository a workspace works on. One row per workspace; deleting the workspace
 * (or the link) removes it.
 */
@Entity
@Getter
@Setter
@Table(name = "workspace_repositories", schema = "workspace")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class WorkspaceRepositoryLink {

    public static final String PROVIDER_GITHUB = "GITHUB";

    @Id
    @Column(name = "workspace_id", nullable = false, updatable = false)
    private UUID workspaceId;

    @Column(name = "provider", nullable = false, length = 32)
    private String provider;

    @Column(name = "owner", nullable = false, length = 100)
    private String owner;

    @Column(name = "name", nullable = false, length = 100)
    private String name;

    @Column(name = "html_url", nullable = false, length = 500)
    private String htmlUrl;

    @Column(name = "default_branch", nullable = false, length = 200)
    private String defaultBranch;

    @Column(name = "is_private", nullable = false)
    private boolean privateRepository;

    @Column(name = "last_synced_at")
    private Instant lastSyncedAt;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public static WorkspaceRepositoryLink link(
            UUID workspaceId,
            String owner,
            String name,
            String htmlUrl,
            String defaultBranch,
            boolean privateRepository
    ) {
        WorkspaceRepositoryLink link = new WorkspaceRepositoryLink();
        link.workspaceId = workspaceId;
        link.provider = PROVIDER_GITHUB;
        link.owner = owner;
        link.name = name;
        link.htmlUrl = htmlUrl;
        link.defaultBranch = defaultBranch;
        link.privateRepository = privateRepository;
        link.lastSyncedAt = Instant.now();
        return link;
    }

    public String fullName() {
        return owner + "/" + name;
    }
}
