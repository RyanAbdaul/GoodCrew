package com.codecrew.app.dto.repository.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LinkRepositoryRequest(

        @NotBlank(message = "url must not be blank")
        @Size(max = 500, message = "url must be at most 500 characters")
        String url
) {
}
