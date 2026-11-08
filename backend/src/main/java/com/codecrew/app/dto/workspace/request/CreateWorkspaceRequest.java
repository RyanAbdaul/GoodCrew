package com.codecrew.app.dto.workspace.request;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public record CreateWorkspaceRequest(

        @NotBlank(message = "title must not be blank")
        @Size(max = 200, message = "title must be at most 200 characters")
        String title,

        @NotBlank(message = "description must not be blank")
        @Size(max = 3000, message = "description must be at most 3000 characters")
        String description,

        @Future(message = "dueDate must be in the future")
        Instant dueDate
) {
}
