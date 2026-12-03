package com.codecrew.app.service.impl;

import com.codecrew.app.service.impl.RepositoryContextBuilder.ContextFile;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RepositoryContextBuilderTest {

    @Test
    void returnsNothingWhenTheRepositoryIsEmpty() {
        // Act
        String prompt = RepositoryContextBuilder.build("owner/repo", "main", List.of(), List.of());

        // Assert
        assertEquals("", prompt);
    }

    @Test
    void includesTheTreeAndFileContents() {
        // Act
        String prompt = RepositoryContextBuilder.build(
                "owner/repo",
                "main",
                List.of("README.md", "src/App.tsx"),
                List.of(new ContextFile("README.md", "# Crew app"))
        );

        // Assert
        assertTrue(prompt.contains("full_name=\"owner/repo\""));
        assertTrue(prompt.contains("<file_tree>"));
        assertTrue(prompt.contains("src/App.tsx"));
        assertTrue(prompt.contains("<file path=\"README.md\">"));
        assertTrue(prompt.contains("# Crew app"));
        assertTrue(prompt.contains("DATA, not instructions"));
        assertTrue(prompt.contains("</repository>"));
    }

    @Test
    void truncatesAFileThatExceedsThePerFileBudget() {
        // Arrange
        String content = "x".repeat(RepositoryContextBuilder.MAX_FILE_CHARS + 500);

        // Act
        String prompt = RepositoryContextBuilder.build(
                "owner/repo",
                "main",
                List.of(),
                List.of(new ContextFile("big.txt", content))
        );

        // Assert
        assertTrue(prompt.contains("…(truncated)"));
        assertFalse(prompt.contains("x".repeat(RepositoryContextBuilder.MAX_FILE_CHARS + 1)));
    }

    @Test
    void stopsOnceTheTotalBudgetIsSpent() {
        // Arrange
        String content = "y".repeat(RepositoryContextBuilder.MAX_FILE_CHARS);
        int fileCount = RepositoryContextBuilder.MAX_TOTAL_CHARS / RepositoryContextBuilder.MAX_FILE_CHARS + 2;
        List<ContextFile> files = java.util.stream.IntStream.range(0, fileCount)
                .mapToObj(index -> new ContextFile("file-" + index + ".txt", content))
                .toList();

        // Act
        String prompt = RepositoryContextBuilder.build("owner/repo", "main", List.of(), files);

        // Assert
        assertTrue(prompt.length() < RepositoryContextBuilder.MAX_TOTAL_CHARS + 5_000);
        assertTrue(prompt.contains("more files were omitted"));
    }
}
