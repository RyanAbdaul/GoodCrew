package com.codecrew.app.dto.application.response;

import com.codecrew.app.entity.Application;

import java.time.Instant;
import java.util.UUID;

public record ApplicationResponse(
        UUID id,
        UUID workspaceId,
        UUID applicantId,
        String status,
        Instant createdAt,
        Instant updatedAt,
        Instant lastAppliedAt
) {

    public static ApplicationResponse from(Application application) {
        return new ApplicationResponse(
                application.getId(),
                application.getWorkspace().getId(),
                application.getApplicant().getId(),
                application.getStatus(),
                application.getCreatedAt().toInstant(),
                application.getUpdatedAt().toInstant(),
                application.getLastAppliedAt().toInstant()
        );
    }
}
