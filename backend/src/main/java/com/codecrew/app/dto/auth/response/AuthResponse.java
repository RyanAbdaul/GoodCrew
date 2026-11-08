package com.codecrew.app.dto.auth.response;

import com.codecrew.app.dto.user.response.UserResponse;

public record AuthResponse(
        String accessToken,
        String refreshToken,
        String tokenType,
        long expiresIn,
        long refreshExpiresIn,
        UserResponse user
) {

    public static AuthResponse of(
            String accessToken,
            String refreshToken,
            long expiresIn,
            long refreshExpiresIn,
            UserResponse user
    ) {
        return new AuthResponse(accessToken, refreshToken, "Bearer", expiresIn, refreshExpiresIn, user);
    }
}
