CREATE TABLE IF NOT EXISTS workspace.workspace_repositories (
    workspace_id UUID PRIMARY KEY,
    provider VARCHAR(32) NOT NULL,
    owner VARCHAR(100) NOT NULL,
    name VARCHAR(100) NOT NULL,
    html_url VARCHAR(500) NOT NULL,
    default_branch VARCHAR(200) NOT NULL,
    is_private BOOLEAN NOT NULL DEFAULT FALSE,
    last_synced_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now(),
    CONSTRAINT fk_workspace_repositories_workspace
        FOREIGN KEY (workspace_id) REFERENCES workspace.workspaces(workspace_id) ON DELETE CASCADE
);
