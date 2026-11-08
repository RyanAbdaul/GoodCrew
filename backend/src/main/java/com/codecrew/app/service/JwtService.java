package com.codecrew.app.service;

import com.codecrew.app.entity.User;
import io.jsonwebtoken.Claims;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.UUID;

public interface JwtService {

    String generateAccessToken(User user);

    String generateRefreshToken(User user);

    Claims decodeToken(String token);

    boolean isValidAccessToken(String token, UserDetails userDetails);

    boolean isValidRefreshToken(String token);

    String extractUsername(String token);

    UUID extractUserId(String token);

    long accessTokenSeconds();

    long refreshTokenSeconds();
}
