package com.codecrew.app.service.impl;

import com.codecrew.app.client.GitHubRepositoryClient.GitHubTreeEntry;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Turns a raw GitHub tree into something a browser (and the AI budget) can handle: no build
 * output, no lockfiles, no binaries, a hard cap on entries.
 */
public final class RepositoryTreeFilter {

    static final int MAX_ENTRIES = 2_000;
    static final int MAX_FILE_BYTES = 250_000;

    private static final List<String> IGNORED_DIRECTORIES = List.of(
            ".git/", "node_modules/", "dist/", "build/", "target/", "out/", "coverage/",
            ".gradle/", ".idea/", ".next/", ".nuxt/", "vendor/", "Pods/", ".venv/", "venv/"
    );

    private static final Set<String> IGNORED_FILES = Set.of(
            "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "composer.lock", "Cargo.lock",
            "poetry.lock", ".DS_Store"
    );

    private RepositoryTreeFilter() {
    }

    public static List<Entry> filter(List<GitHubTreeEntry> entries) {
        List<Entry> result = new ArrayList<>();

        for (GitHubTreeEntry entry : entries) {
            if (result.size() >= MAX_ENTRIES) {
                break;
            }
            if (!"blob".equals(entry.type()) || entry.path() == null || entry.path().isBlank()) {
                continue;
            }
            if (isIgnored(entry.path()) || entry.size() > MAX_FILE_BYTES) {
                continue;
            }
            result.add(new Entry(entry.path(), entry.sha(), entry.size()));
        }

        result.sort(Comparator.comparing(Entry::path));
        return List.copyOf(result);
    }

    /**
     * Direct children of {@code directory} ("" for the repository root), files first by name.
     */
    public static List<Entry> children(List<Entry> entries, String directory) {
        String prefix = directory == null || directory.isBlank() ? "" : directory + "/";
        List<Entry> children = new ArrayList<>();

        for (Entry entry : entries) {
            if (!entry.path().startsWith(prefix)) {
                continue;
            }
            String remainder = entry.path().substring(prefix.length());
            if (remainder.isEmpty()) {
                continue;
            }
            if (remainder.indexOf('/') < 0) {
                children.add(entry);
            }
        }

        return List.copyOf(children);
    }

    public static boolean isTextFile(String path) {
        String lower = path.toLowerCase(Locale.ROOT);
        int dot = lower.lastIndexOf('.');
        if (dot < 0) {
            return false;
        }
        return switch (lower.substring(dot)) {
            case ".md", ".txt", ".java", ".kt", ".py", ".js", ".jsx", ".ts", ".tsx", ".json",
                 ".yml", ".yaml", ".sql", ".css", ".scss", ".html", ".sh", ".properties",
                 ".gradle", ".xml", ".toml", ".env", ".cfg", ".ini", ".rb", ".go", ".rs",
                 ".c", ".h", ".cpp", ".hpp", ".cs", ".php" -> true;
            default -> false;
        };
    }

    private static boolean isIgnored(String path) {
        String lower = path.toLowerCase(Locale.ROOT);

        for (String directory : IGNORED_DIRECTORIES) {
            if (lower.startsWith(directory.toLowerCase(Locale.ROOT))
                    || lower.contains("/" + directory.toLowerCase(Locale.ROOT))) {
                return true;
            }
        }

        int slash = lower.lastIndexOf('/');
        String fileName = slash < 0 ? lower : lower.substring(slash + 1);
        return IGNORED_FILES.contains(fileName);
    }

    public record Entry(String path, String sha, int size) {
    }
}
