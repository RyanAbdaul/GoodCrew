package com.codecrew.app.service.impl;

import com.codecrew.app.dto.auth.response.AuthResponse;
import com.codecrew.app.dto.auth.request.LoginRequest;
import com.codecrew.app.dto.auth.request.RefreshTokenRequest;
import com.codecrew.app.dto.auth.request.RegisterRequest;
import com.codecrew.app.dto.user.response.UserResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.exception.EmailAlreadyExistsException;
import com.codecrew.app.exception.InvalidTokenException;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.security.oauth.OAuthCodeStore;
import com.codecrew.app.service.AuthenticationService;
import com.codecrew.app.service.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthenticationServiceImpl implements AuthenticationService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final OAuthCodeStore oauthCodeStore;

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());

        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new EmailAlreadyExistsException(email);
        }

        User user = User.create(
                request.name().trim(),
                email,
                passwordEncoder.encode(request.password())
        );
        userRepository.save(user);

        return issueTokens(user);
    }

    @Override
    public AuthResponse login(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        normalizeEmail(request.email()),
                        request.password()
                )
        );

        User user = (User) authentication.getPrincipal();
        return issueTokens(user);
    }

    @Override
    public AuthResponse refresh(RefreshTokenRequest request) {
        String refreshToken = request.refreshToken().trim();

        if (!jwtService.isValidRefreshToken(refreshToken)) {
            throw new InvalidTokenException("Refresh token is invalid or expired");
        }

        String email = jwtService.extractUsername(refreshToken);
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new InvalidTokenException(
                        "The user linked to this refresh token no longer exists"));

        return issueTokens(user);
    }

    @Override
    @Transactional
    public AuthResponse issueTokens(User user) {
        return AuthResponse.of(
                jwtService.generateAccessToken(user),
                jwtService.generateRefreshToken(user),
                jwtService.accessTokenSeconds(),
                jwtService.refreshTokenSeconds(),
                UserResponse.from(user)
        );
    }

    @Override
    public AuthResponse exchangeOAuthCode(String code) {
        return oauthCodeStore.consume(code.trim());
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
