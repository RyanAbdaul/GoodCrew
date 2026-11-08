package com.codecrew.app.controller;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.dto.chat.response.ChatEventResponse;
import com.codecrew.app.dto.chat.response.ChatEventType;
import com.codecrew.app.dto.chat.request.SendMessageRequest;
import com.codecrew.app.dto.chat.request.UpdateMessageRequest;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.ChatService;
import com.codecrew.app.service.JwtService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.messaging.converter.JacksonJsonMessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import org.springframework.web.socket.sockjs.client.SockJsClient;
import org.springframework.web.socket.sockjs.client.WebSocketTransport;

import java.lang.reflect.Type;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "app.chat.insecure-handshake=true"
)
class ChatStompIntegrationTest {

    private static final String ORIGIN = "http://localhost:5181";

    @LocalServerPort
    private int port;

    @Autowired
    private ChatService chatService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private WebSocketStompClient stompClient;

    @BeforeEach
    void setUp() {
        SockJsClient sockJsClient = new SockJsClient(
                List.of(new WebSocketTransport(new StandardWebSocketClient())));

        stompClient = new WebSocketStompClient(sockJsClient);
        stompClient.setMessageConverter(new JacksonJsonMessageConverter());
    }

    @AfterEach
    void tearDown() {
        stompClient.stop();
    }

    @Test
    void broadcastsPersistedMessageToSubscribers() throws Exception {
        // Arrange
        User sender = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(sender);
        addMember(workspace, sender);
        BlockingQueue<ChatEventResponse> received = new LinkedBlockingQueue<>();
        StompSession session = connect(jwtService.generateAccessToken(sender));
        subscribe(session, workspace.getId(), received);

        // Act
        session.send(
                sendDestination(workspace.getId()),
                new SendMessageRequest("hello crew")
        );

        // Assert
        ChatEventResponse event = received.poll(10, TimeUnit.SECONDS);
        assertNotNull(event);
        assertEquals(ChatEventType.CREATED, event.type());
        assertNotNull(event.message().messageId());
        assertEquals(7, event.message().messageId().version());
        assertEquals(workspace.getId(), event.message().workspaceId());
        assertEquals("hello crew", event.message().message());
        assertNotNull(event.message().sentAt());
        assertNotNull(event.message().updatedAt());
        assertNotNull(event.message().sender());
        assertEquals(sender.getId(), event.message().sender().id());
        assertEquals(1, countMessages(workspace.getId()));
    }

    @Test
    void broadcastsUpdatedAndDeletedEvents() throws Exception {
        // Arrange
        User sender = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(sender);
        addMember(workspace, sender);
        BlockingQueue<ChatEventResponse> received = new LinkedBlockingQueue<>();
        StompSession session = connect(jwtService.generateAccessToken(sender));
        subscribe(session, workspace.getId(), received);

        session.send(sendDestination(workspace.getId()), new SendMessageRequest("hello crew"));
        ChatEventResponse created = received.poll(10, TimeUnit.SECONDS);
        assertNotNull(created);
        UUID messageId = created.message().messageId();

        // Act
        chatService.update(
                workspace.getId(),
                messageId,
                sender,
                new UpdateMessageRequest("edited text")
        );

        // Assert
        ChatEventResponse updated = received.poll(10, TimeUnit.SECONDS);
        assertNotNull(updated);
        assertEquals(ChatEventType.UPDATED, updated.type());
        assertEquals(messageId, updated.message().messageId());
        assertEquals("edited text", updated.message().message());

        // Act
        chatService.delete(workspace.getId(), messageId, sender);

        // Assert
        ChatEventResponse deleted = received.poll(10, TimeUnit.SECONDS);
        assertNotNull(deleted);
        assertEquals(ChatEventType.DELETED, deleted.type());
        assertEquals(messageId, deleted.message().messageId());
        assertEquals(0, countMessages(workspace.getId()));
    }

    @Test
    void deliversExactlyOneCopyToEverySubscriber() throws Exception {
        // Arrange
        User sender = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(sender);
        addMember(workspace, sender);
        BlockingQueue<ChatEventResponse> firstReceived = new LinkedBlockingQueue<>();
        BlockingQueue<ChatEventResponse> secondReceived = new LinkedBlockingQueue<>();
        String token = jwtService.generateAccessToken(sender);
        StompSession first = connect(token);
        StompSession second = connect(token);
        subscribe(first, workspace.getId(), firstReceived);
        subscribe(second, workspace.getId(), secondReceived);

        // Act
        first.send(sendDestination(workspace.getId()), new SendMessageRequest("one room, everyone hears it"));

        // Assert
        assertEquals("one room, everyone hears it",
                firstReceived.poll(10, TimeUnit.SECONDS).message().message());
        assertEquals("one room, everyone hears it",
                secondReceived.poll(10, TimeUnit.SECONDS).message().message());
        assertNull(firstReceived.poll(500, TimeUnit.MILLISECONDS));
        assertNull(secondReceived.poll(500, TimeUnit.MILLISECONDS));
    }

    @Test
    void doesNotAcceptMessagesFromNonMembers() throws Exception {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(member);
        addMember(workspace, member);
        User stranger = saveUser("Alan Turing");
        BlockingQueue<ChatEventResponse> received = new LinkedBlockingQueue<>();
        StompSession subscriber = connect(jwtService.generateAccessToken(member));
        subscribe(subscriber, workspace.getId(), received);
        StompSession strangerSession = connect(jwtService.generateAccessToken(stranger));

        // Act
        strangerSession.send(
                sendDestination(workspace.getId()),
                new SendMessageRequest("let me in")
        );

        // Assert
        assertNull(received.poll(3, TimeUnit.SECONDS));
        assertEquals(0, countMessages(workspace.getId()));
    }

    @Test
    void rejectsConnectWithoutAnAccessToken() throws Exception {
        // Arrange
        BlockingQueue<StompHeaders> errorFrames = new LinkedBlockingQueue<>();

        // Act
        connectWithoutWaiting(null, new StompSessionHandlerAdapter() {
            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                errorFrames.add(headers);
            }
        });

        // Assert
        StompHeaders error = errorFrames.poll(10, TimeUnit.SECONDS);
        assertNotNull(error);
        assertNotNull(error.getFirst("message"));
    }

    @Test
    void rejectsSubscriptionFromNonMembers() throws Exception {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(member);
        addMember(workspace, member);
        User stranger = saveUser("Alan Turing");
        BlockingQueue<StompHeaders> errorFrames = new LinkedBlockingQueue<>();
        StompSession strangerSession = connect(
                jwtService.generateAccessToken(stranger),
                new StompSessionHandlerAdapter() {
                    @Override
                    public void handleFrame(StompHeaders headers, Object payload) {
                        errorFrames.add(headers);
                    }
                }
        );

        // Act
        strangerSession.subscribe(topic(workspace.getId()), new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return ChatEventResponse.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
            }
        });

        // Assert
        StompHeaders error = errorFrames.poll(10, TimeUnit.SECONDS);
        assertNotNull(error);
        assertNotNull(error.getFirst("message"));
    }

    private StompSession connect(String accessToken) throws Exception {
        return connect(accessToken, new StompSessionHandlerAdapter() {
        });
    }

    private StompSession connect(String accessToken, StompSessionHandlerAdapter handler) throws Exception {
        return stompClient
                .connectAsync(
                        "ws://localhost:" + port + "/chat",
                        handshakeHeaders(),
                        connectHeaders(accessToken),
                        handler
                )
                .get(10, TimeUnit.SECONDS);
    }

    private void connectWithoutWaiting(String accessToken, StompSessionHandlerAdapter handler) {
        stompClient.connectAsync(
                "ws://localhost:" + port + "/chat",
                handshakeHeaders(),
                connectHeaders(accessToken),
                handler
        );
    }

    private WebSocketHttpHeaders handshakeHeaders() {
        WebSocketHttpHeaders handshakeHeaders = new WebSocketHttpHeaders();
        handshakeHeaders.set("Origin", ORIGIN);
        return handshakeHeaders;
    }

    private StompHeaders connectHeaders(String accessToken) {
        StompHeaders connectHeaders = new StompHeaders();
        if (accessToken != null) {
            connectHeaders.add("Authorization", "Bearer " + accessToken);
        }
        return connectHeaders;
    }

    private void subscribe(
            StompSession session,
            UUID workspaceId,
            BlockingQueue<ChatEventResponse> sink
    ) throws Exception {
        session.subscribe(topic(workspaceId), new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return ChatEventResponse.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                sink.add((ChatEventResponse) payload);
            }
        });

        // The broker processes SUBSCRIBE asynchronously; give it a moment so the
        // send below cannot race ahead of the subscription.
        Thread.sleep(300);
    }

    private String sendDestination(UUID workspaceId) {
        return "/app/workspaces/" + workspaceId + "/chat";
    }

    private String topic(UUID workspaceId) {
        return "/topic/workspaces/" + workspaceId + "/chat";
    }

    private Integer countMessages(UUID workspaceId) {
        return jdbcTemplate.queryForObject(
                "select count(*) from workspace.chat_messages where workspace_id = ?",
                Integer.class,
                workspaceId
        );
    }

    private User saveUser(String name) {
        String email = name.toLowerCase().replace(" ", ".") + "-" + UUID.randomUUID() + "@example.com";
        return userRepository.save(User.create(name, email, "password-hash"));
    }

    private Workspace saveWorkspace(User owner) {
        return workspaceRepository.save(
                Workspace.create("Alpha", "A shared project workspace", null, owner)
        );
    }

    private void addMember(Workspace workspace, User user) {
        workspaceMemberRepository.save(
                WorkspaceMember.create(workspace, user, WorkspaceRole.TEAM_LEAD)
        );
    }
}
