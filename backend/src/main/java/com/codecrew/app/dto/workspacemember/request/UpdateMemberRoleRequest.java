package com.codecrew.app.dto.workspacemember.request;

import com.codecrew.app.entity.WorkspaceRole;
import jakarta.validation.constraints.NotNull;

public record UpdateMemberRoleRequest(

        @NotNull(message = "role must not be null")
        WorkspaceRole role
) {
}
