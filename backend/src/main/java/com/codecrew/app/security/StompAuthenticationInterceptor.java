package com.codecrew.app.security;

import com.codecrew.app.entity.User;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.service.JwtService;
import io.jsonwebtoken.JwtException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Authenticates the STOMP CONNECT frame and authorizes workspace chat subscriptions.
 *
 * <p>A browser cannot attach an {@code Authorization} header to the WebSocket upgrade, but
 * it can send one as a native header on the STOMP CONNECT frame. The authenticated user is
 * stored as the session principal, which is what {@code @MessageMapping} handlers receive.
 * Frames without a valid access token are rejected, regardless of the HTTP handshake mode.
 *
 * <p>{@code SUBSCRIBE} frames for {@code /topic/workspaces/{workspaceId}/chat} are limited to
 * workspace members so a connected user cannot eavesdrop on another workspace's chat.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StompAuthenticationInterceptor implements ChannelInterceptor {

    static final String AUTHORIZATION_HEADER = "Authorization";
    private static final String BEARER_PREFIX = "Bearer ";

    private static final Pattern WORKSPACE_CHAT_TOPIC = Pattern.compile(
            "^/topic/workspaces/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/chat$"
    );

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final WorkspaceMemberRepository workspaceMemberRepository;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

        if (accessor == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())
                || StompCommand.STOMP.equals(accessor.getCommand())) {
            authenticate(accessor);
        } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            authorizeSubscription(accessor);
        }

        return message;
    }

    private void authenticate(StompHeaderAccessor accessor) {
        String authorization = accessor.getFirstNativeHeader(AUTHORIZATION_HEADER);

        if (authorization == null || !authorization.startsWith(BEARER_PREFIX)) {
            throw new AccessDeniedException("A bearer access token is required to connect");
        }

        String token = authorization.substring(BEARER_PREFIX.length()).trim();

        try {
            String username = jwtService.extractUsername(token);
            UserDetails userDetails = userDetailsService.loadUserByUsername(username);

            if (!jwtService.isValidAccessToken(token, userDetails)) {
                throw new AccessDeniedException("The access token is invalid or expired");
            }

            accessor.setUser(new UsernamePasswordAuthenticationToken(
                    userDetails,
                    null,
                    userDetails.getAuthorities()
            ));
        } catch (JwtException | IllegalArgumentException | UsernameNotFoundException ex) {
            log.debug("Rejected STOMP CONNECT: {}", ex.getMessage());
            throw new AccessDeniedException("The access token is invalid or expired");
        }
    }

    private void authorizeSubscription(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();

        if (destination == null) {
            return;
        }

        Matcher matcher = WORKSPACE_CHAT_TOPIC.matcher(destination);
        if (!matcher.matches()) {
            return;
        }

        UUID workspaceId = UUID.fromString(matcher.group(1));
        UUID userId = requireUserId(accessor.getUser());

        if (!workspaceMemberRepository.existsByIdWorkspaceIdAndIdUserId(workspaceId, userId)) {
            throw new AccessDeniedException("You are not a member of this workspace");
        }
    }

    private UUID requireUserId(Principal principal) {
        if (principal instanceof Authentication authentication
                && authentication.getPrincipal() instanceof User user) {
            return user.getId();
        }

        throw new AccessDeniedException("Authentication required");
    }
}
