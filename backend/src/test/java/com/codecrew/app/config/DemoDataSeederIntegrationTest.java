package com.codecrew.app.config;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "app.demo-data.enabled=true")
@Transactional
class DemoDataSeederIntegrationTest {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private WorkspaceRepository workspaceRepository;

    @Autowired
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private DemoDataSeeder seeder;

    @Test
    void seedsFiveUsersWhoCanSignInWithTheDemoPassword() {
        // Arrange
        List<String> emails = List.of(
                "test1@gmail.com",
                "test2@gmail.com",
                "test3@gmail.com",
                "test4@gmail.com",
                "test5@gmail.com"
        );

        // Act
        List<User> users = emails.stream()
                .map(email -> userRepository.findByEmailIgnoreCase(email).orElseThrow())
                .toList();

        // Assert
        assertEquals(5, users.size());
        assertTrue(users.stream()
                .allMatch(user -> passwordEncoder.matches("test12345", user.getPassword())));
    }

    @Test
    void seedsOneWorkspaceWithAllFiveMembersAndDistinctRoles() {
        // Arrange
        User owner = userRepository.findByEmailIgnoreCase("test1@gmail.com").orElseThrow();

        // Act
        Workspace workspace = workspaceRepository.findAll().stream()
                .filter(candidate -> candidate.getTitle().equals("Demo Crew"))
                .findFirst()
                .orElseThrow();
        Map<WorkspaceRole, Long> roles = workspaceMemberRepository
                .findByIdWorkspaceIdOrderByJoinedAtAsc(workspace.getId())
                .stream()
                .collect(Collectors.groupingBy(member -> member.getRole(), Collectors.counting()));

        // Assert
        assertEquals(owner.getId(), workspace.getOwner().getId());
        assertEquals(5, roles.values().stream().mapToLong(Long::longValue).sum());
        assertTrue(roles.containsKey(WorkspaceRole.TEAM_LEAD));
        assertTrue(roles.containsKey(WorkspaceRole.FRONTEND_DEVELOPER));
        assertTrue(roles.containsKey(WorkspaceRole.BACKEND_DEVELOPER));
        assertTrue(roles.containsKey(WorkspaceRole.DATABASE_MANAGER));
        assertTrue(roles.containsKey(WorkspaceRole.DEVOPS_ENGINEER));
    }

    @Test
    void doesNotDuplicateDataWhenRunAgain() {
        // Arrange
        long usersBefore = userRepository.count();
        long workspacesBefore = workspaceRepository.count();

        // Act
        seeder.run(null);

        // Assert
        assertEquals(usersBefore, userRepository.count());
        assertEquals(workspacesBefore, workspaceRepository.count());
    }
}
