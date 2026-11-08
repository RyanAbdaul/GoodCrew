package com.codecrew.app.dto.auth.request;

import jakarta.validation.constraints.NotBlank;

public record OAuthExchangeRequest(

        @NotBlank(message = "code must not be blank")
        String code
) {
}
