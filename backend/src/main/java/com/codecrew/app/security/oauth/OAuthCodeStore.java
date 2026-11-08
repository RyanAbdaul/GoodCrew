package com.codecrew.app.security.oauth;

import com.codecrew.app.config.OAuthProperties;
import com.codecrew.app.dto.auth.response.AuthResponse;
import com.codecrew.app.exception.InvalidTokenException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.util.UUID;

/**
 * Short-lived, single-use codes that carry an issued token pair from the OAuth callback to
 * the SPA. Tokens never appear in the browser URL or history.
 */
@Component
@RequiredArgsConstructor
public class OAuthCodeStore {

    private static final String KEY_PREFIX = "auth:oauth:code:";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final OAuthProperties properties;

    public String issue(AuthResponse tokens) {
        String code = UUID.randomUUID().toString().replace("-", "");
        redisTemplate.opsForValue().set(
                KEY_PREFIX + code,
                objectMapper.writeValueAsString(tokens),
                properties.codeTtl()
        );
        return code;
    }

    public AuthResponse consume(String code) {
        String payload = redisTemplate.opsForValue().getAndDelete(KEY_PREFIX + code);

        if (payload == null) {
            throw new InvalidTokenException("OAuth sign-in code is invalid or expired");
        }

        try {
            return objectMapper.readValue(payload, AuthResponse.class);
        } catch (JacksonException ex) {
            throw new InvalidTokenException("OAuth sign-in code is invalid or expired");
        }
    }
}
