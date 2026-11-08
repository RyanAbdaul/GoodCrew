CREATE TABLE workspaces (
    workspace_id UUID PRIMARY KEY,
    title        VARCHAR(200)  NOT NULL,
    description  VARCHAR(3000) NOT NULL,
    due_date     TIMESTAMPTZ,
    status       VARCHAR(32)   NOT NULL,
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT ck_workspaces_status
        CHECK (status IN ('PENDING', 'ACTIVE', 'COMPLETED', 'CLOSED'))
);

CREATE TABLE workspace_members (
    workspace_id   UUID        NOT NULL,
    user_id        UUID        NOT NULL,
    workspace_role VARCHAR(32) NOT NULL,
    joined_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT pk_workspace_members PRIMARY KEY (workspace_id, user_id),
    CONSTRAINT fk_workspace_members_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    CONSTRAINT fk_workspace_members_user FOREIGN KEY (user_id)
        REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT ck_workspace_members_role
        CHECK (workspace_role IN (
            'TEAM_LEAD',
            'FRONTEND_DEVELOPER',
            'BACKEND_DEVELOPER',
            'DATABASE_MANAGER',
            'DEVOPS_ENGINEER',
            'QA_ENGINEER',
            'OTHER'
        ))
);

CREATE INDEX idx_workspace_members_user ON workspace_members (user_id);

CREATE TRIGGER workspaces_set_updated_at
    BEFORE UPDATE ON workspaces
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();
