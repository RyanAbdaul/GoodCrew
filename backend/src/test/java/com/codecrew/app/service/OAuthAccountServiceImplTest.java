package com.codecrew.app.service;

import com.codecrew.app.entity.User;
import com.codecrew.app.exception.OAuthAccountLinkException;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.service.impl.OAuthAccountServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OAuthAccountServiceImplTest {

    @Mock
    private UserRepository userRepository;

    @InjectMocks
    private OAuthAccountServiceImpl service;

    @Test
    void createsPasswordlessAccountWhenEmailIsUnknown() {
        // Arrange
        when(userRepository.findByEmailIgnoreCase("ada@example.com")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        // Act
        User user = service.linkOrCreate("github", "42", "Ada Lovelace", "Ada@Example.com");

        // Assert
        assertEquals("ada@example.com", user.getEmail());
        assertEquals("github", user.getOauthProvider());
        assertEquals("42", user.getOauthProviderId());
        assertNull(user.getPassword());
    }

    @Test
    void linksExistingPasswordAccount() {
        // Arrange
        User existing = User.create("Ada Lovelace", "ada@example.com", "bcrypt-hash");
        existing.setId(UUID.randomUUID());
        when(userRepository.findByEmailIgnoreCase("ada@example.com")).thenReturn(Optional.of(existing));
        when(userRepository.saveAndFlush(existing)).thenReturn(existing);

        // Act
        User linked = service.linkOrCreate("github", "42", "Ada Lovelace", "ada@example.com");

        // Assert
        assertEquals("github", linked.getOauthProvider());
        assertEquals("42", linked.getOauthProviderId());
        assertEquals("bcrypt-hash", linked.getPassword());
    }

    @Test
    void reusesAccountAlreadyLinkedToTheSameIdentity() {
        // Arrange
        User existing = User.createOAuth("Ada Lovelace", "ada@example.com", "github", "42");
        existing.setId(UUID.randomUUID());
        when(userRepository.findByEmailIgnoreCase("ada@example.com")).thenReturn(Optional.of(existing));

        // Act
        User linked = service.linkOrCreate("github", "42", "Ada Lovelace", "ada@example.com");

        // Assert
        assertNotNull(linked.getId());
        verify(userRepository, never()).saveAndFlush(any(User.class));
    }

    @Test
    void rejectsIdentityThatWouldTakeOverAnotherOAuthAccount() {
        // Arrange
        User existing = User.createOAuth("Ada Lovelace", "ada@example.com", "github", "99");
        existing.setId(UUID.randomUUID());
        when(userRepository.findByEmailIgnoreCase("ada@example.com")).thenReturn(Optional.of(existing));

        // Act
        OAuthAccountLinkException exception = assertThrows(
                OAuthAccountLinkException.class,
                () -> service.linkOrCreate("github", "42", "Ada Lovelace", "ada@example.com")
        );

        // Assert
        assertEquals(
                "This email is already linked to a different OAuth identity",
                exception.getMessage()
        );
    }
}
