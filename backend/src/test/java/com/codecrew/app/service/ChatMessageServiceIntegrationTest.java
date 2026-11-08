package com.codecrew.app.service;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.dto.chat.response.ChatMessageResponse;
import com.codecrew.app.dto.common.PageResponse;
import com.codecrew.app.dto.chat.request.SendMessageRequest;
import com.codecrew.app.dto.chat.request.UpdateMessageRequest;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
class ChatMessageServiceIntegrationTest {

    @Autowired
    private ChatService chatService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void listsMessagesNewestFirstAcrossPages() {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspaceWithMember(member);
        send(workspace, member, "one");
        send(workspace, member, "two");
        send(workspace, member, "three");

        // Act
        PageResponse<ChatMessageResponse> firstPage = chatService.list(
                workspace.getId(),
                member,
                0,
                2
        );
        PageResponse<ChatMessageResponse> secondPage = chatService.list(
                workspace.getId(),
                member,
                1,
                2
        );

        // Assert
        assertEquals(2, firstPage.content().size());
        assertEquals(List.of("three", "two"), messagesOf(firstPage));
        assertEquals(3, firstPage.totalElements());
        assertEquals(2, firstPage.totalPages());
        assertEquals(List.of("one"), messagesOf(secondPage));
    }

    @Test
    void bumpsUpdatedAtWhenMessageIsEdited() {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspaceWithMember(member);
        ChatMessageResponse sent = send(workspace, member, "hello crew");
        jdbcTemplate.update(
                "update workspace.chat_messages set updated_at = now() - interval '1 day' where id = ?",
                sent.messageId()
        );

        // Act
        ChatMessageResponse updated = chatService.update(
                workspace.getId(),
                sent.messageId(),
                member,
                new UpdateMessageRequest("edited text")
        );

        // Assert
        assertEquals("edited text", updated.message());
        assertTrue(updated.updatedAt().isAfter(Instant.now().minusSeconds(60)));
    }

    @Test
    void deletesTheMessageRow() {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspaceWithMember(member);
        ChatMessageResponse sent = send(workspace, member, "hello crew");

        // Act
        chatService.delete(workspace.getId(), sent.messageId(), member);

        // Assert
        assertEquals(0, countMessages(workspace.getId()));
    }

    private List<String> messagesOf(PageResponse<ChatMessageResponse> page) {
        return page.content().stream().map(ChatMessageResponse::message).toList();
    }

    private ChatMessageResponse send(Workspace workspace, User sender, String text) {
        return chatService.send(workspace.getId(), sender, new SendMessageRequest(text));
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

    private Workspace saveWorkspaceWithMember(User owner) {
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Alpha", "A shared project workspace", null, owner)
        );
        workspaceMemberRepository.save(
                WorkspaceMember.create(workspace, owner, WorkspaceRole.TEAM_LEAD)
        );
        return workspace;
    }
}
