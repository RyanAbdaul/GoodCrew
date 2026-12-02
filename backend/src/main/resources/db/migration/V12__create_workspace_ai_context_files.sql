CREATE TABLE IF NOT EXISTS workspace.workspace_ai_context_files (
    workspace_id UUID NOT NULL,
    path VARCHAR(500) NOT NULL,
    sha VARCHAR(64) NOT NULL,
    size_bytes INTEGER NOT NULL,
    added_by UUID NOT NULL,
    added_at TIMESTAMP NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, path),
    CONSTRAINT fk_ai_context_files_workspace
        FOREIGN KEY (workspace_id) REFERENCES workspace.workspace_repositories(workspace_id)
        ON DELETE CASCADE,
    CONSTRAINT fk_ai_context_files_added_by
        FOREIGN KEY (added_by) REFERENCES identity.users(user_id)
);
