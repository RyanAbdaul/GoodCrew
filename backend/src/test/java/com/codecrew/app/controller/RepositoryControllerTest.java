package com.codecrew.app.controller;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.client.GitHubRepositoryClient;
import com.codecrew.app.client.GitHubRepositoryClient.GitHubRepository;
import com.codecrew.app.client.GitHubRepositoryClient.GitHubTreeEntry;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceAiContextFileRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.repository.WorkspaceRepositoryLinkRepository;
import com.codecrew.app.service.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class RepositoryControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Autowired
    private WorkspaceRepositoryLinkRepository linkRepository;

    @Autowired
    private WorkspaceAiContextFileRepository contextFileRepository;

    @Autowired
    private JwtService jwtService;

    @MockitoBean
    private GitHubRepositoryClient githubClient;

    @Test
    void returnsNoContentWhenNoRepositoryIsLinked() throws Exception {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(lead);

        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/workspaces/{id}/repository", workspace.getId())
                .header("Authorization", bearer(lead)));

        // Assert
        result.andExpect(status().isNoContent());
    }

    @Test
    void linksAPublicRepository() throws Exception {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(lead);
        when(githubClient.repository("owner", "repo")).thenReturn(
                new GitHubRepository("owner", "repo", "owner/repo",
                        "https://github.com/owner/repo", "main", false));

        // Act
        ResultActions result = mockMvc.perform(put("/api/v1/workspaces/{id}/repository", workspace.getId())
                .header("Authorization", bearer(lead))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"url": "https://github.com/owner/repo"}
                        """));

        // Assert
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$.fullName").value("owner/repo"))
                .andExpect(jsonPath("$.defaultBranch").value("main"))
                .andExpect(jsonPath("$.privateRepository").value(false));
        assertTrue(linkRepository.findById(workspace.getId()).isPresent());
    }

    @Test
    void rejectsLinkingWhenTheMemberIsNotATeamLead() throws Exception {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        User developer = saveUser("Grace Hopper");
        Workspace workspace = saveWorkspace(lead);
        workspaceMemberRepository.save(WorkspaceMember.create(
                workspace, developer, WorkspaceRole.FRONTEND_DEVELOPER));

        // Act
        ResultActions result = mockMvc.perform(put("/api/v1/workspaces/{id}/repository", workspace.getId())
                .header("Authorization", bearer(developer))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"url": "https://github.com/owner/repo"}
                        """));

        // Assert
        result.andExpect(status().isForbidden());
    }

    @Test
    void listsTheLinkedRepositoryTree() throws Exception {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(lead);
        linkRepository.save(com.codecrew.app.entity.WorkspaceRepositoryLink.link(
                workspace.getId(), "owner", "repo", "https://github.com/owner/repo", "main", false));
        when(githubClient.tree("owner", "repo", "main")).thenReturn(List.of(
                new GitHubTreeEntry("README.md", "blob", "sha-readme", 40),
                new GitHubTreeEntry("src/App.tsx", "blob", "sha-app", 120)
        ));

        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/workspaces/{id}/repository/tree", workspace.getId())
                .header("Authorization", bearer(lead)));

        // Assert
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$.entries.length()").value(2))
                .andExpect(jsonPath("$.entries[0].name").value("src"))
                .andExpect(jsonPath("$.entries[0].type").value("DIRECTORY"))
                .andExpect(jsonPath("$.entries[1].name").value("README.md"));
    }

    @Test
    void pinsFilesIntoTheAiContext() throws Exception {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(lead);
        linkRepository.save(com.codecrew.app.entity.WorkspaceRepositoryLink.link(
                workspace.getId(), "owner", "repo", "https://github.com/owner/repo", "main", false));
        when(githubClient.tree("owner", "repo", "main")).thenReturn(List.of(
                new GitHubTreeEntry("README.md", "blob", "sha-readme", 40)
        ));

        // Act
        ResultActions result = mockMvc.perform(
                put("/api/v1/workspaces/{id}/repository/ai-context", workspace.getId())
                        .header("Authorization", bearer(lead))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"paths": ["README.md"]}
                                """));

        // Assert
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$.files.length()").value(1))
                .andExpect(jsonPath("$.files[0].path").value("README.md"));
        assertEquals(1, contextFileRepository.findByIdWorkspaceIdOrderByIdPathAsc(workspace.getId()).size());
    }

    @Test
    void unlinksTheRepository() throws Exception {
        // Arrange
        User lead = saveUser("Ada Lovelace");
        Workspace workspace = saveWorkspace(lead);
        linkRepository.save(com.codecrew.app.entity.WorkspaceRepositoryLink.link(
                workspace.getId(), "owner", "repo", "https://github.com/owner/repo", "main", false));

        // Act
        ResultActions result = mockMvc.perform(delete("/api/v1/workspaces/{id}/repository", workspace.getId())
                .header("Authorization", bearer(lead)));

        // Assert
        result.andExpect(status().isNoContent());
        assertTrue(linkRepository.findById(workspace.getId()).isEmpty());
    }

    private User saveUser(String name) {
        String email = name.toLowerCase().replace(" ", ".") + "-" + UUID.randomUUID() + "@example.com";
        return userRepository.save(User.create(name, email, "password-hash"));
    }

    private Workspace saveWorkspace(User owner) {
        Workspace workspace = workspaceRepository.save(
                Workspace.create("Crew", "Repository test workspace", null, owner));
        workspaceMemberRepository.save(WorkspaceMember.create(
                workspace, owner, WorkspaceRole.TEAM_LEAD));
        return workspace;
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateAccessToken(user);
    }
}
