package com.codecrew.app.dto.application.response;

import com.codecrew.app.entity.Application;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import org.junit.jupiter.api.Test;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ApplicationResponseTest {

    @Test
    void mapsApplicationToResponse() {
        // Arrange
        UUID applicationId = UUID.randomUUID();
        UUID workspaceId = UUID.randomUUID();
        UUID applicantId = UUID.randomUUID();
        Instant createdAt = Instant.parse("2026-01-01T10:00:00Z");
        Instant updatedAt = Instant.parse("2026-01-02T10:00:00Z");
        Instant lastAppliedAt = Instant.parse("2026-01-03T10:00:00Z");

        User applicant = User.create("Applicant", "applicant@example.com", "password");
        applicant.setId(applicantId);
        Workspace workspace = Workspace.create("Workspace", "Description", null, applicant);
        workspace.setId(workspaceId);

        Application application = new Application();
        application.setId(applicationId);
        application.setWorkspace(workspace);
        application.setApplicant(applicant);
        application.setStatus("Pending");
        application.setCreatedAt(Timestamp.from(createdAt));
        application.setUpdatedAt(Timestamp.from(updatedAt));
        application.setLastAppliedAt(Timestamp.from(lastAppliedAt));

        // Act
        ApplicationResponse response = ApplicationResponse.from(application);

        // Assert
        assertEquals(applicationId, response.id());
        assertEquals(workspaceId, response.workspaceId());
        assertEquals(applicantId, response.applicantId());
        assertEquals("Pending", response.status());
        assertEquals(createdAt, response.createdAt());
        assertEquals(updatedAt, response.updatedAt());
        assertEquals(lastAppliedAt, response.lastAppliedAt());
    }
}
