package com.codecrew.app.service;

import com.codecrew.app.dto.auth.request.LoginRequest;
import com.codecrew.app.dto.auth.request.RefreshTokenRequest;
import com.codecrew.app.dto.auth.request.RegisterRequest;
import com.codecrew.app.dto.auth.response.AuthResponse;
import com.codecrew.app.entity.User;

public interface AuthenticationService {

    AuthResponse register(RegisterRequest request);

    AuthResponse login(LoginRequest request);

    AuthResponse refresh(RefreshTokenRequest request);

    /** Issues an access/refresh pair for a user that was authenticated outside this service. */
    AuthResponse issueTokens(User user);

    /** Consumes a single-use OAuth sign-in code and returns the stored token pair. */
    AuthResponse exchangeOAuthCode(String code);
}
