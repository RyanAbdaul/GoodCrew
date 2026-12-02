package com.codecrew.app.controller;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceStatus;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.service.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class WorkspaceExploreControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private JwtService jwtService;

    @Test
    void exploresWorkspacesByStatus() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        Workspace active = saveWorkspace("Active Workspace", user, WorkspaceStatus.ACTIVE);
        saveWorkspace("Pending Workspace", user, WorkspaceStatus.PENDING);

        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/workspaces/explore")
                .param("status", "ACTIVE")
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '%s')]".formatted(active.getId())).isNotEmpty())
                .andExpect(jsonPath("$[?(@.status != 'ACTIVE')]").isEmpty());
    }

    @Test
    void exploresAllWorkspacesWhenStatusIsOmitted() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");
        Workspace active = saveWorkspace("Active Workspace", user, WorkspaceStatus.ACTIVE);
        Workspace pending = saveWorkspace("Pending Workspace", user, WorkspaceStatus.PENDING);

        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/workspaces/explore")
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '%s')]".formatted(active.getId())).isNotEmpty())
                .andExpect(jsonPath("$[?(@.id == '%s')]".formatted(pending.getId())).isNotEmpty());
    }

    @Test
    void rejectsUnauthenticatedExplore() throws Exception {
        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/workspaces/explore"));

        // Assert
        result.andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsInvalidWorkspaceStatus() throws Exception {
        // Arrange
        User user = saveUser("Ada Lovelace");

        // Act
        ResultActions result = mockMvc.perform(get("/api/v1/workspaces/explore")
                .param("status", "NOT_A_STATUS")
                .header("Authorization", bearer(user)));

        // Assert
        result.andExpect(status().isBadRequest());
    }

    private User saveUser(String name) {
        String email = name.toLowerCase().replace(" ", ".") + "-" + UUID.randomUUID() + "@example.com";
        return userRepository.save(User.create(name, email, "password-hash"));
    }

    private Workspace saveWorkspace(String title, User owner, WorkspaceStatus status) {
        Workspace workspace = Workspace.create(title, "Explore test workspace", null, owner);
        workspace.setStatus(status);
        return workspaceRepository.save(workspace);
    }

    private String bearer(User user) {
        return "Bearer " + jwtService.generateAccessToken(user);
    }
}
