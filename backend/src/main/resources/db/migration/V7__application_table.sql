CREATE SCHEMA IF NOT EXISTS application;

CREATE TABLE IF NOT EXISTS application.applications (
    id UUID PRIMARY KEY NOT NULL,
    workspace_id UUID NOT NULL REFERENCES workspace.workspaces(workspace_id),
    applicant_id UUID NOT NULL REFERENCES identity.users(user_id),
    applicant_cv BYTEA NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now()
);