package com.codecrew.app.service.impl;

import com.codecrew.app.client.GitHubRepositoryClient.GitHubTreeEntry;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RepositoryTreeFilterTest {

    @Test
    void keepsSourceFilesAndDropsBuildOutput() {
        // Arrange
        List<GitHubTreeEntry> entries = List.of(
                blob("src/App.tsx", 120),
                blob("node_modules/react/index.js", 4000),
                blob("dist/bundle.js", 5000),
                blob("package-lock.json", 9000),
                blob(".git/config", 120)
        );

        // Act
        List<RepositoryTreeFilter.Entry> result = RepositoryTreeFilter.filter(entries);

        // Assert
        assertEquals(1, result.size());
        assertEquals("src/App.tsx", result.get(0).path());
    }

    @Test
    void dropsFilesAboveTheSizeLimit() {
        // Arrange
        List<GitHubTreeEntry> entries = List.of(
                blob("small.txt", 100),
                blob("huge.bin", RepositoryTreeFilter.MAX_FILE_BYTES + 1)
        );

        // Act
        List<RepositoryTreeFilter.Entry> result = RepositoryTreeFilter.filter(entries);

        // Assert
        assertEquals(1, result.size());
        assertEquals("small.txt", result.get(0).path());
    }

    @Test
    void dropsDirectoriesFromTheRawTree() {
        // Arrange
        List<GitHubTreeEntry> entries = List.of(
                new GitHubTreeEntry("src", "tree", "sha-1", 0),
                blob("src/main.ts", 10)
        );

        // Act
        List<RepositoryTreeFilter.Entry> result = RepositoryTreeFilter.filter(entries);

        // Assert
        assertEquals(1, result.size());
    }

    @Test
    void capsTheNumberOfEntries() {
        // Arrange
        List<GitHubTreeEntry> entries = new ArrayList<>();
        for (int index = 0; index < RepositoryTreeFilter.MAX_ENTRIES + 50; index++) {
            entries.add(blob("src/file-" + index + ".java", 10));
        }

        // Act
        List<RepositoryTreeFilter.Entry> result = RepositoryTreeFilter.filter(entries);

        // Assert
        assertEquals(RepositoryTreeFilter.MAX_ENTRIES, result.size());
    }

    @Test
    void recognisesTextExtensions() {
        // Act + Assert
        assertTrue(RepositoryTreeFilter.isTextFile("README.md"));
        assertTrue(RepositoryTreeFilter.isTextFile("src/App.TSX"));
        assertFalse(RepositoryTreeFilter.isTextFile("logo.png"));
        assertFalse(RepositoryTreeFilter.isTextFile("Makefile"));
    }

    private GitHubTreeEntry blob(String path, int size) {
        return new GitHubTreeEntry(path, "blob", "sha-" + path, size);
    }
}
