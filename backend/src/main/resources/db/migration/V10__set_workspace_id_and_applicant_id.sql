
ALTER TABLE application.applications
    ADD CONSTRAINT uk_applications_workspace_applicant
        UNIQUE (workspace_id, applicant_id);