package com.codecrew.app.config;


import com.codecrew.app.security.StompAuthenticationInterceptor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/*
* Notes:
* A message broker is basically middle-man... it just directs the messages to the right place
*
* */


@Configuration
@EnableWebSocketMessageBroker // It tells spring this app will use real-time communication
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final ChatProperties chatProperties;
    private final StompAuthenticationInterceptor stompAuthenticationInterceptor;

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic");
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        // Authenticate the STOMP CONNECT frame and expose the user to @MessageMapping.
        registration.interceptors(stompAuthenticationInterceptor);
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        /*
        * We are creating or defining an endpoint for our chat
        * WithSockJS: This makes the app accessable to more users
        *   It supports a fallback to a normal http connection if websocket falls down
        *   It forces the client to use SockJS-compatible code
        * If it's not there: none of the above is available
        */
        var registration = registry.addEndpoint("/chat");

        // No configured origins means Spring's default: same-origin only.
        var allowedOrigins = chatProperties.allowedOrigins();
        if (allowedOrigins != null && !allowedOrigins.isEmpty()) {
            registration.setAllowedOrigins(allowedOrigins.toArray(String[]::new));
        }

        registration.withSockJS();
    }
}
