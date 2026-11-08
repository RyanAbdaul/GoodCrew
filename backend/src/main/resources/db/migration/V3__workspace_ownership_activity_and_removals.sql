ALTER TABLE workspaces ADD COLUMN owner_id UUID;
ALTER TABLE workspaces ADD COLUMN last_activity_at TIMESTAMPTZ;

UPDATE workspaces w
SET owner_id = (
    SELECT m.user_id
    FROM workspace_members m
    WHERE m.workspace_id = w.workspace_id
    ORDER BY (m.workspace_role = 'TEAM_LEAD') DESC, m.joined_at ASC
    LIMIT 1
);

UPDATE workspaces
SET last_activity_at = updated_at
WHERE last_activity_at IS NULL;

UPDATE workspace_members m
SET workspace_role = 'TEAM_LEAD'
WHERE m.workspace_role <> 'TEAM_LEAD'
  AND EXISTS (
      SELECT 1
      FROM workspaces w
      WHERE w.workspace_id = m.workspace_id
        AND w.owner_id = m.user_id
  );

ALTER TABLE workspaces ALTER COLUMN owner_id SET NOT NULL;
ALTER TABLE workspaces ALTER COLUMN last_activity_at SET NOT NULL;

ALTER TABLE workspaces
    ADD CONSTRAINT fk_workspaces_owner
        FOREIGN KEY (owner_id) REFERENCES users (user_id);

CREATE INDEX idx_workspaces_owner ON workspaces (owner_id);

CREATE TABLE workspace_member_removal_requests (
    request_id         UUID PRIMARY KEY,
    workspace_id       UUID        NOT NULL,
    target_user_id     UUID        NOT NULL,
    requested_by       UUID        NOT NULL,
    status             VARCHAR(32) NOT NULL,
    required_approvals INTEGER     NOT NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at        TIMESTAMPTZ,
    CONSTRAINT fk_removal_requests_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (workspace_id) ON DELETE CASCADE,
    CONSTRAINT fk_removal_requests_target FOREIGN KEY (target_user_id)
        REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT fk_removal_requests_requester FOREIGN KEY (requested_by)
        REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT ck_removal_requests_status
        CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED')),
    CONSTRAINT ck_removal_requests_required
        CHECK (required_approvals >= 1)
);

CREATE UNIQUE INDEX uq_removal_requests_pending_target
    ON workspace_member_removal_requests (workspace_id, target_user_id)
    WHERE status = 'PENDING';

CREATE INDEX idx_removal_requests_workspace
    ON workspace_member_removal_requests (workspace_id, status);

CREATE TABLE workspace_member_removal_approvals (
    request_id  UUID        NOT NULL,
    user_id     UUID        NOT NULL,
    decision    VARCHAR(16) NOT NULL,
    decided_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT pk_removal_approvals PRIMARY KEY (request_id, user_id),
    CONSTRAINT fk_removal_approvals_request FOREIGN KEY (request_id)
        REFERENCES workspace_member_removal_requests (request_id) ON DELETE CASCADE,
    CONSTRAINT fk_removal_approvals_user FOREIGN KEY (user_id)
        REFERENCES users (user_id) ON DELETE CASCADE,
    CONSTRAINT ck_removal_approvals_decision
        CHECK (decision IN ('APPROVED', 'REJECTED'))
);
