package com.codecrew.app.security.oauth;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.dto.auth.response.AuthResponse;
import com.codecrew.app.dto.user.response.UserResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.exception.InvalidTokenException;
import com.codecrew.app.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
class OAuthCodeStoreTest {

    @Autowired
    private OAuthCodeStore codeStore;

    @Autowired
    private UserRepository userRepository;

    @Test
    void consumesTheCodeExactlyOnce() {
        // Arrange
        AuthResponse tokens = tokens();

        // Act
        String code = codeStore.issue(tokens);
        AuthResponse first = codeStore.consume(code);

        // Assert
        assertEquals("access-token", first.accessToken());
        assertEquals("refresh-token", first.refreshToken());
        assertThrows(InvalidTokenException.class, () -> codeStore.consume(code));
    }

    @Test
    void rejectsUnknownCodes() {
        // Act
        InvalidTokenException exception = assertThrows(
                InvalidTokenException.class,
                () -> codeStore.consume("does-not-exist")
        );

        // Assert
        assertEquals("OAuth sign-in code is invalid or expired", exception.getMessage());
    }

    private AuthResponse tokens() {
        User user = User.create("Ada Lovelace", "ada-" + UUID.randomUUID() + "@example.com", "hash");
        user.setId(UUID.randomUUID());
        return AuthResponse.of(
                "access-token",
                "refresh-token",
                900,
                604800,
                UserResponse.from(user)
        );
    }
}
