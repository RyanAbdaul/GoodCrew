package com.codecrew.app.dto.workspacemember.request;

import com.codecrew.app.entity.WorkspaceRole;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record AddMemberRequest(

        @NotNull(message = "userId must not be null")
        UUID userId,

        @NotNull(message = "role must not be null")
        WorkspaceRole role
) {
}
