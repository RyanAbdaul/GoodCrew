package com.codecrew.app.dto.application.request;

import jakarta.validation.constraints.NotNull;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

public record UpdateApplicationRequest(

        @NotNull(message = "applicationId must not be null")
        UUID applicationId,

        @NotNull(message = "cv must not be null")
        MultipartFile cv
) {
}
