package com.codecrew.app.service.impl;

import com.codecrew.app.exception.InvalidRepositoryUrlException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class RepositoryUrlsTest {

    @Test
    void parsesAStandardGitHubUrl() {
        // Act
        RepositoryUrls.Parsed parsed = RepositoryUrls.parse("https://github.com/Spring-Projects/Spring-Boot");

        // Assert
        assertEquals("Spring-Projects", parsed.owner());
        assertEquals("Spring-Boot", parsed.name());
        assertEquals("https://github.com/Spring-Projects/Spring-Boot", parsed.htmlUrl());
    }

    @Test
    void stripsTheGitSuffixAndTrailingSlash() {
        // Act
        RepositoryUrls.Parsed parsed = RepositoryUrls.parse("https://github.com/owner/repo.git/");

        // Assert
        assertEquals("owner", parsed.owner());
        assertEquals("repo", parsed.name());
    }

    @Test
    void upgradesHttpToHttps() {
        // Act
        RepositoryUrls.Parsed parsed = RepositoryUrls.parse("http://github.com/owner/repo");

        // Assert
        assertEquals("https://github.com/owner/repo", parsed.htmlUrl());
    }

    @Test
    void rejectsOtherHosts() {
        // Act + Assert
        assertThrows(
                InvalidRepositoryUrlException.class,
                () -> RepositoryUrls.parse("https://gitlab.com/owner/repo")
        );
    }

    @Test
    void rejectsNonHttpSchemes() {
        // Act + Assert
        assertThrows(
                InvalidRepositoryUrlException.class,
                () -> RepositoryUrls.parse("ftp://github.com/owner/repo")
        );
    }

    @Test
    void rejectsCredentialsInTheUrl() {
        // Act + Assert
        assertThrows(
                InvalidRepositoryUrlException.class,
                () -> RepositoryUrls.parse("https://user:token@github.com/owner/repo")
        );
    }

    @Test
    void rejectsUrlsWithoutARepositoryName() {
        // Act + Assert
        assertThrows(
                InvalidRepositoryUrlException.class,
                () -> RepositoryUrls.parse("https://github.com/owner")
        );
    }

    @Test
    void rejectsBlankInput() {
        // Act + Assert
        assertThrows(InvalidRepositoryUrlException.class, () -> RepositoryUrls.parse("  "));
    }
}
