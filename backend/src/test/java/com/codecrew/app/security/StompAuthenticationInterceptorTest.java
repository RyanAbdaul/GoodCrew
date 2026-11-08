package com.codecrew.app.security;

import com.codecrew.app.entity.User;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.service.JwtService;
import io.jsonwebtoken.MalformedJwtException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetailsService;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class StompAuthenticationInterceptorTest {

    @Mock
    private JwtService jwtService;

    @Mock
    private UserDetailsService userDetailsService;

    @Mock
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Mock
    private MessageChannel channel;

    @InjectMocks
    private StompAuthenticationInterceptor interceptor;

    @Test
    void setsTheAuthenticatedUserWhenTheAccessTokenIsValid() {
        // Arrange
        User user = User.create("Ada Lovelace", "ada@example.com", "password-hash");
        user.setId(UUID.randomUUID());

        when(jwtService.extractUsername("good-token")).thenReturn("ada@example.com");
        when(userDetailsService.loadUserByUsername("ada@example.com")).thenReturn(user);
        when(jwtService.isValidAccessToken("good-token", user)).thenReturn(true);

        // Act
        Message<?> result = interceptor.preSend(connectMessage("Bearer good-token"), channel);

        // Assert
        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(result, StompHeaderAccessor.class);
        Authentication authentication = (Authentication) accessor.getUser();
        assertEquals(user, authentication.getPrincipal());
        assertEquals(1, authentication.getAuthorities().size());
    }

    @Test
    void rejectsConnectWithoutAnAuthorizationHeader() {
        // Arrange
        Message<byte[]> message = connectMessage(null);

        // Act
        AccessDeniedException exception = assertThrows(
                AccessDeniedException.class,
                () -> interceptor.preSend(message, channel)
        );

        // Assert
        assertEquals("A bearer access token is required to connect", exception.getMessage());
        verifyNoInteractions(jwtService, userDetailsService);
    }

    @Test
    void rejectsConnectWhenTheAccessTokenCannotBeDecoded() {
        // Arrange
        when(jwtService.extractUsername("bad-token"))
                .thenThrow(new MalformedJwtException("malformed"));

        // Act
        AccessDeniedException exception = assertThrows(
                AccessDeniedException.class,
                () -> interceptor.preSend(connectMessage("Bearer bad-token"), channel)
        );

        // Assert
        assertEquals("The access token is invalid or expired", exception.getMessage());
    }

    @Test
    void rejectsConnectWhenTheAccessTokenIsExpired() {
        // Arrange
        User user = User.create("Ada Lovelace", "ada@example.com", "password-hash");
        user.setId(UUID.randomUUID());

        when(jwtService.extractUsername("stale-token")).thenReturn("ada@example.com");
        when(userDetailsService.loadUserByUsername("ada@example.com")).thenReturn(user);
        when(jwtService.isValidAccessToken("stale-token", user)).thenReturn(false);

        // Act
        AccessDeniedException exception = assertThrows(
                AccessDeniedException.class,
                () -> interceptor.preSend(connectMessage("Bearer stale-token"), channel)
        );

        // Assert
        assertEquals("The access token is invalid or expired", exception.getMessage());
    }

    @Test
    void leavesNonConnectFramesUntouched() {
        // Arrange
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);
        accessor.setDestination("/app/workspaces/1/chat");
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        // Act
        Message<?> result = interceptor.preSend(message, channel);

        // Assert
        assertSame(message, result);
        verifyNoInteractions(jwtService, userDetailsService);
    }

    @Test
    void allowsChatSubscriptionWhenUserIsAMember() {
        // Arrange
        User user = user();
        UUID workspaceId = UUID.randomUUID();

        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, user.getId()))
                .thenReturn(true);

        // Act
        Message<?> result = interceptor.preSend(subscribeMessage(workspaceId, user), channel);

        // Assert
        assertNotNull(result);
    }

    @Test
    void rejectsChatSubscriptionWhenUserIsNotAMember() {
        // Arrange
        User user = user();
        UUID workspaceId = UUID.randomUUID();

        when(workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, user.getId()))
                .thenReturn(false);

        // Act
        AccessDeniedException exception = assertThrows(
                AccessDeniedException.class,
                () -> interceptor.preSend(subscribeMessage(workspaceId, user), channel)
        );

        // Assert
        assertEquals("You are not a member of this workspace", exception.getMessage());
    }

    @Test
    void ignoresSubscriptionsToOtherDestinations() {
        // Arrange
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination("/topic/something-else");
        Message<byte[]> message = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        // Act
        Message<?> result = interceptor.preSend(message, channel);

        // Assert
        assertSame(message, result);
        verifyNoInteractions(workspaceMemberRepository);
    }

    private Message<byte[]> subscribeMessage(UUID workspaceId, User user) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination("/topic/workspaces/" + workspaceId + "/chat");
        accessor.setUser(new UsernamePasswordAuthenticationToken(user, null, user.getAuthorities()));
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    private User user() {
        User user = User.create("Ada Lovelace", "ada@example.com", "password-hash");
        user.setId(UUID.randomUUID());
        return user;
    }

    private Message<byte[]> connectMessage(String authorization) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        if (authorization != null) {
            accessor.setNativeHeader("Authorization", authorization);
        }
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }
}
