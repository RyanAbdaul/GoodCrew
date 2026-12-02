package com.codecrew.app.dto.repository.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record UpdateAiContextRequest(

        @NotNull(message = "paths must not be null")
        @Size(max = 20, message = "at most 20 files can be pinned to the AI context")
        List<@NotBlank(message = "paths must not contain blank values")
                @Size(max = 500, message = "each path must be at most 500 characters")
                String> paths
) {
}
