package com.codecrew.app;

import com.codecrew.app.entity.ChatMessage;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
class ChatMessageSchemaIntegrationTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Test
    void persistsMessageWithUuidV7AndTimestamps() {
        // Arrange
        User owner = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(owner);

        // Act
        UUID id = transactionTemplate.execute(status -> {
            ChatMessage message = ChatMessage.create(workspace, owner, "Hello crew");
            entityManager.persist(message);
            entityManager.flush();
            return message.getId();
        });
        ChatMessage loaded = transactionTemplate.execute(
                status -> entityManager.find(ChatMessage.class, id)
        );

        // Assert
        assertNotNull(id);
        assertEquals(7, id.version());
        assertNotNull(loaded);
        assertEquals("Hello crew", loaded.getMessage());
        assertEquals(workspace.getId(), loaded.getWorkspace().getId());
        assertEquals(owner.getId(), loaded.getSender().getId());
        assertNotNull(loaded.getSentAt());
        assertNotNull(loaded.getUpdatedAt());
    }

    @Test
    void rejectsMessageLongerThan6000Characters() {
        // Arrange
        User owner = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(owner);
        String tooLong = "x".repeat(6001);

        // Act
        DataIntegrityViolationException exception = assertThrows(
                DataIntegrityViolationException.class,
                () -> insertMessage(workspace.getId(), owner.getId(), tooLong)
        );

        // Assert
        assertNotNull(exception.getMessage());
        assertEquals(0, countMessages(workspace.getId()));
    }

    @Test
    void rejectsBlankMessage() {
        // Arrange
        User owner = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(owner);

        // Act
        DataIntegrityViolationException exception = assertThrows(
                DataIntegrityViolationException.class,
                () -> insertMessage(workspace.getId(), owner.getId(), "   ")
        );

        // Assert
        assertNotNull(exception.getMessage());
        assertEquals(0, countMessages(workspace.getId()));
    }

    @Test
    void rejectsMessageForUnknownWorkspace() {
        // Arrange
        User owner = saveUser("Ada Lovelace");

        // Act
        DataIntegrityViolationException exception = assertThrows(
                DataIntegrityViolationException.class,
                () -> insertMessage(UUID.randomUUID(), owner.getId(), "Hello crew")
        );

        // Assert
        assertNotNull(exception.getMessage());
    }

    @Test
    void deletingWorkspaceCascadesMessages() {
        // Arrange
        User owner = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(owner);
        insertMessage(workspace.getId(), owner.getId(), "Hello crew");

        // Act
        jdbcTemplate.update(
                "delete from workspace.workspaces where workspace_id = ?",
                workspace.getId()
        );

        // Assert
        assertEquals(0, countMessages(workspace.getId()));
    }

    @Test
    void deletingSenderCascadesMessages() {
        // Arrange
        User owner = saveUser("Ada Lovelace");
        User sender = saveUser("Alan Turing");
        Workspace workspace = saveWorkspace(owner);
        insertMessage(workspace.getId(), sender.getId(), "Hello crew");

        // Act
        jdbcTemplate.update("delete from identity.users where user_id = ?", sender.getId());

        // Assert
        assertEquals(0, countMessages(workspace.getId()));
    }

    @Test
    void bumpsUpdatedAtOnUpdate() {
        // Arrange
        User owner = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(owner);
        UUID messageId = insertMessage(workspace.getId(), owner.getId(), "Hello crew");
        jdbcTemplate.update(
                "update workspace.chat_messages set updated_at = now() - interval '1 day' where id = ?",
                messageId
        );

        // Act
        jdbcTemplate.update(
                "update workspace.chat_messages set message = ? where id = ?",
                "Hello again",
                messageId
        );

        // Assert
        Instant updatedAt = jdbcTemplate.queryForObject(
                "select updated_at from workspace.chat_messages where id = ?",
                Instant.class,
                messageId
        );
        assertNotNull(updatedAt);
        assertTrue(updatedAt.isAfter(Instant.now().minusSeconds(60)));
    }

    private UUID insertMessage(UUID workspaceId, UUID senderId, String message) {
        UUID messageId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                insert into workspace.chat_messages (id, workspace_id, message, sender_id)
                values (?, ?, ?, ?)
                """,
                messageId,
                workspaceId,
                message,
                senderId
        );
        return messageId;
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
        return workspaceRepository.save(Workspace.create("Alpha", "A shared project workspace", null, owner));
    }
}
