CREATE TABLE workspace.chat_messages (
    id           UUID          PRIMARY KEY,
    workspace_id UUID          NOT NULL,
    message      VARCHAR(6000) NOT NULL,
    sender_id    UUID          NOT NULL,
    sent_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CONSTRAINT fk_chat_messages_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspace.workspaces (workspace_id) ON DELETE CASCADE,
    CONSTRAINT fk_chat_messages_sender FOREIGN KEY (sender_id)
        REFERENCES identity.users (user_id) ON DELETE CASCADE,
    CONSTRAINT ck_chat_messages_not_blank CHECK (btrim(message) <> '')
);

CREATE INDEX idx_chat_messages_workspace_sent
    ON workspace.chat_messages (workspace_id, sent_at);

CREATE TRIGGER chat_messages_set_updated_at
    BEFORE UPDATE ON workspace.chat_messages
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();
