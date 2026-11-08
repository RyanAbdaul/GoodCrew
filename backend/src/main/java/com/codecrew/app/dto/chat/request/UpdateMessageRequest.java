package com.codecrew.app.dto.chat.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateMessageRequest(

        @NotBlank(message = "Message must not be blank")
        @Size(max = 6000, message = "Message must be at most 6000 characters")
        String message
) {
}
