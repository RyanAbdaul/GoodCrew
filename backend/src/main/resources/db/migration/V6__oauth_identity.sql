ALTER TABLE identity.users
    ALTER COLUMN password_hash DROP NOT NULL;

ALTER TABLE identity.users
    ADD COLUMN oauth_provider VARCHAR(32),
    ADD COLUMN oauth_provider_id VARCHAR(64);

-- PostgreSQL allows several rows with NULLs, so password accounts are unaffected.
ALTER TABLE identity.users
    ADD CONSTRAINT uq_users_oauth_identity UNIQUE (oauth_provider, oauth_provider_id);
