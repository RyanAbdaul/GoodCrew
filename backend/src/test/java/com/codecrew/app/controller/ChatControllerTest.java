package com.codecrew.app.controller;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.dto.chat.response.ChatMessageResponse;
import com.codecrew.app.dto.chat.request.SendMessageRequest;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.ChatService;
import com.codecrew.app.service.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class ChatControllerTest {

    @Autowired
    private MockMvc mockMvc;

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

    @Test
    void listsWorkspaceMessagesForMembers() throws Exception {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(member);
        addMember(workspace, member, WorkspaceRole.TEAM_LEAD);
        ChatMessageResponse sent = chatService.send(
                workspace.getId(),
                member,
                new SendMessageRequest("hello crew")
        );

        // Act / Assert
        mockMvc.perform(get("/api/v1/workspaces/{workspaceId}/messages", workspace.getId())
                        .header("Authorization", bearer(member)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].messageId").value(sent.messageId().toString()))
                .andExpect(jsonPath("$.content[0].message").value("hello crew"))
                .andExpect(jsonPath("$.content[0].sender.id").value(member.getId().toString()))
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void rejectsHistoryForNonMembers() throws Exception {
        // Arrange
        User member = saveUser("Ada Lovelace");
        User stranger = saveUser("Alan Turing");
        Workspace workspace = saveWorkspace(member);
        addMember(workspace, member, WorkspaceRole.TEAM_LEAD);

        // Act / Assert
        mockMvc.perform(get("/api/v1/workspaces/{workspaceId}/messages", workspace.getId())
                        .header("Authorization", bearer(stranger)))
                .andExpect(status().isForbidden());
    }

    @Test
    void updatesOwnMessage() throws Exception {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(member);
        addMember(workspace, member, WorkspaceRole.TEAM_LEAD);
        ChatMessageResponse sent = chatService.send(
                workspace.getId(),
                member,
                new SendMessageRequest("hello crew")
        );

        // Act / Assert
        mockMvc.perform(patch(
                                "/api/v1/workspaces/{workspaceId}/messages/{messageId}",
                                workspace.getId(),
                                sent.messageId()
                        )
                        .header("Authorization", bearer(member))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message": "edited text"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("edited text"));
    }

    @Test
    void rejectsEditFromAnotherMember() throws Exception {
        // Arrange
        User sender = saveUser("Ada Lovelace");
        User otherMember = saveUser("Grace Hopper");
        Workspace workspace = saveWorkspace(sender);
        addMember(workspace, sender, WorkspaceRole.TEAM_LEAD);
        addMember(workspace, otherMember, WorkspaceRole.BACKEND_DEVELOPER);
        ChatMessageResponse sent = chatService.send(
                workspace.getId(),
                sender,
                new SendMessageRequest("hello crew")
        );

        // Act / Assert
        mockMvc.perform(patch(
                                "/api/v1/workspaces/{workspaceId}/messages/{messageId}",
                                workspace.getId(),
                                sent.messageId()
                        )
                        .header("Authorization", bearer(otherMember))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message": "hijacked"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void returnsNotFoundWhenTheMessageDoesNotExist() throws Exception {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(member);
        addMember(workspace, member, WorkspaceRole.TEAM_LEAD);

        // Act / Assert
        mockMvc.perform(patch(
                                "/api/v1/workspaces/{workspaceId}/messages/{messageId}",
                                workspace.getId(),
                                UUID.randomUUID()
                        )
                        .header("Authorization", bearer(member))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"message": "edited text"}
                                """))
                .andExpect(status().isNotFound());
    }

    @Test
    void deletesOwnMessage() throws Exception {
        // Arrange
        User member = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(member);
        addMember(workspace, member, WorkspaceRole.TEAM_LEAD);
        ChatMessageResponse sent = chatService.send(
                workspace.getId(),
                member,
                new SendMessageRequest("hello crew")
        );

        // Act / Assert
        mockMvc.perform(delete(
                                "/api/v1/workspaces/{workspaceId}/messages/{messageId}",
                                workspace.getId(),
                                sent.messageId()
                        )
                        .header("Authorization", bearer(member)))
                .andExpect(status().isNoContent());

        assertTrue(chatService.list(workspace.getId(), member, 0, 50).content().isEmpty());
    }

    @Test
    void rejectsDeleteFromRegularMembers() throws Exception {
        // Arrange
        User sender = saveUser("Ada Lovelace");
        User otherMember = saveUser("Grace Hopper");
        Workspace workspace = saveWorkspace(sender);
        addMember(workspace, sender, WorkspaceRole.TEAM_LEAD);
        addMember(workspace, otherMember, WorkspaceRole.BACKEND_DEVELOPER);
        ChatMessageResponse sent = chatService.send(
                workspace.getId(),
                sender,
                new SendMessageRequest("hello crew")
        );

        // Act / Assert
        mockMvc.perform(delete(
                                "/api/v1/workspaces/{workspaceId}/messages/{messageId}",
                                workspace.getId(),
                                sent.messageId()
                        )
                        .header("Authorization", bearer(otherMember)))
                .andExpect(status().isForbidden());
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateAccessToken(user);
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

    private void addMember(Workspace workspace, User user, WorkspaceRole role) {
        workspaceMemberRepository.save(WorkspaceMember.create(workspace, user, role));
    }
}
