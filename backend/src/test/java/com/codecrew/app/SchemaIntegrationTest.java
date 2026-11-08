package com.codecrew.app;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
class SchemaIntegrationTest {

    private static final List<String> APPLICATION_TABLES = List.of(
            "identity.users",
            "identity.user_roles",
            "workspace.workspaces",
            "workspace.workspace_members",
            "workspace.workspace_member_removal_requests",
            "workspace.workspace_member_removal_approvals",
            "workspace.chat_messages"
    );

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void applicationTablesLiveInAggregateSchemas() {
        // Arrange
        List<String> expectedTables = APPLICATION_TABLES;

        // Act
        List<String> actualTables = jdbcTemplate.queryForList(
                """
                select table_schema || '.' || table_name
                from information_schema.tables
                where table_schema in ('identity', 'workspace')
                """,
                String.class
        );

        // Assert
        assertTrue(actualTables.containsAll(expectedTables));
    }

    @Test
    void applicationTablesAreNotLeftInPublicSchema() {
        // Arrange
        List<String> applicationTableNames = APPLICATION_TABLES.stream()
                .map(qualifiedName -> qualifiedName.substring(qualifiedName.indexOf('.') + 1))
                .toList();

        // Act
        List<String> publicTables = jdbcTemplate.queryForList(
                """
                select table_name
                from information_schema.tables
                where table_schema = 'public'
                """,
                String.class
        );

        // Assert
        assertFalse(publicTables.stream().anyMatch(applicationTableNames::contains));
    }
}
