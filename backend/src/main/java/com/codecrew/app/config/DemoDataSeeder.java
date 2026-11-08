package com.codecrew.app.config;

import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

/**
 * Seeds local demo users and one workspace for frontend work.
 *
 * <p>Enabled only with {@code app.demo-data.enabled=true} (or {@code APP_DEMO_DATA_ENABLED=true}).
 * It is idempotent: if {@code test1@gmail.com} already exists nothing is written, so it is safe
 * to leave enabled on a developer machine and never runs in production by default.
 *
 * <p>Every demo account uses the password {@code test12345}:
 * <ul>
 *   <li>{@code test1@gmail.com} — TEAM_LEAD (workspace owner)</li>
 *   <li>{@code test2@gmail.com} — FRONTEND_DEVELOPER</li>
 *   <li>{@code test3@gmail.com} — BACKEND_DEVELOPER</li>
 *   <li>{@code test4@gmail.com} — DATABASE_MANAGER</li>
 *   <li>{@code test5@gmail.com} — DEVOPS_ENGINEER</li>
 * </ul>
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.demo-data.enabled", havingValue = "true")
public class DemoDataSeeder implements ApplicationRunner {

    static final String DEMO_PASSWORD = "test12345";
    static final String OWNER_EMAIL = "test1@gmail.com";
    static final String WORKSPACE_TITLE = "Demo Crew";

    private final UserRepository userRepository;
    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (userRepository.existsByEmailIgnoreCase(OWNER_EMAIL)) {
            log.info("Demo data already present ({} exists); skipping seeding", OWNER_EMAIL);
            return;
        }

        User test1 = createUser("Test One", "test1@gmail.com");
        User test2 = createUser("Test Two", "test2@gmail.com");
        User test3 = createUser("Test Three", "test3@gmail.com");
        User test4 = createUser("Test Four", "test4@gmail.com");
        User test5 = createUser("Test Five", "test5@gmail.com");

        Workspace workspace = Workspace.create(
                WORKSPACE_TITLE,
                "A seeded crew for local development and frontend testing.",
                Instant.now().plus(30, ChronoUnit.DAYS),
                test1
        );
        workspaceRepository.saveAndFlush(workspace);

        workspaceMemberRepository.saveAll(List.of(
                WorkspaceMember.create(workspace, test1, WorkspaceRole.TEAM_LEAD),
                WorkspaceMember.create(workspace, test2, WorkspaceRole.FRONTEND_DEVELOPER),
                WorkspaceMember.create(workspace, test3, WorkspaceRole.BACKEND_DEVELOPER),
                WorkspaceMember.create(workspace, test4, WorkspaceRole.DATABASE_MANAGER),
                WorkspaceMember.create(workspace, test5, WorkspaceRole.DEVOPS_ENGINEER)
        ));

        log.info(
                "Seeded demo workspace '{}' (owner {}, {} members). Login with test1..test5@gmail.com / test12345",
                workspace.getTitle(),
                OWNER_EMAIL,
                workspaceMemberRepository.countByIdWorkspaceId(workspace.getId())
        );
    }

    private User createUser(String name, String email) {
        return userRepository.save(
                User.create(name, email, passwordEncoder.encode(DEMO_PASSWORD))
        );
    }
}
