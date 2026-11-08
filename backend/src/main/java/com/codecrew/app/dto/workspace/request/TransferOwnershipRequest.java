package com.codecrew.app.dto.workspace.request;

import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record TransferOwnershipRequest(

        @NotNull(message = "userId must not be null")
        UUID userId
) {
}
