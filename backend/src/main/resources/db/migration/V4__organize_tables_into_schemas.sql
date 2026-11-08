CREATE SCHEMA IF NOT EXISTS identity;
CREATE SCHEMA IF NOT EXISTS workspace;

ALTER TABLE users SET SCHEMA identity;
ALTER TABLE user_roles SET SCHEMA identity;

ALTER TABLE workspaces SET SCHEMA workspace;
ALTER TABLE workspace_members SET SCHEMA workspace;
ALTER TABLE workspace_member_removal_requests SET SCHEMA workspace;
ALTER TABLE workspace_member_removal_approvals SET SCHEMA workspace;
