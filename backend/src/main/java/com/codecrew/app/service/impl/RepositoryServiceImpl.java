package com.codecrew.app.service.impl;

import com.codecrew.app.client.GitHubRepositoryClient;
import com.codecrew.app.client.GitHubRepositoryClient.GitHubFile;
import com.codecrew.app.client.GitHubRepositoryClient.GitHubRepository;
import com.codecrew.app.dto.repository.request.LinkRepositoryRequest;
import com.codecrew.app.dto.repository.request.UpdateAiContextRequest;
import com.codecrew.app.dto.repository.response.AiContextResponse;
import com.codecrew.app.dto.repository.response.RepositoryFileResponse;
import com.codecrew.app.dto.repository.response.RepositoryResponse;
import com.codecrew.app.dto.repository.response.RepositoryTreeResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.WorkspaceAiContextFile;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRepositoryLink;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.exception.InvalidRepositoryPathException;
import com.codecrew.app.exception.InvalidTokenException;
import com.codecrew.app.exception.RepositoryAccessDeniedException;
import com.codecrew.app.exception.RepositoryFileNotTextException;
import com.codecrew.app.exception.RepositoryFileTooLargeException;
import com.codecrew.app.exception.RepositoryNotLinkedException;
import com.codecrew.app.exception.RepositoryNotFoundException;
import com.codecrew.app.exception.RepositoryRateLimitedException;
import com.codecrew.app.exception.RepositoryUnavailableException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.exception.WorkspaceNotFoundException;
import com.codecrew.app.repository.WorkspaceAiContextFileRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.repository.WorkspaceRepositoryLinkRepository;
import com.codecrew.app.service.RepositoryService;
import com.codecrew.app.service.impl.RepositoryTreeFilter.Entry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Slf4j
@Service
@RequiredArgsConstructor
public class RepositoryServiceImpl implements RepositoryService {

    static final int MAX_FILE_BYTES = 200 * 1024;
    static final int MAX_AI_CONTEXT_FILES = 20;
    static final int MAX_AI_CONTEXT_BYTES = 400 * 1024;
    private static final Duration CACHE_TTL = Duration.ofMinutes(10);
    private static final String ROOT = "";

    private final WorkspaceRepository workspaceRepository;
    private final WorkspaceMemberRepository workspaceMemberRepository;
    private final WorkspaceRepositoryLinkRepository linkRepository;
    private final WorkspaceAiContextFileRepository contextFileRepository;
    private final GitHubRepositoryClient githubClient;

    private final Map<String, Cached<List<Entry>>> treeCache = new ConcurrentHashMap<>();
    private final Map<String, Cached<byte[]>> fileCache = new ConcurrentHashMap<>();

    @Override
    @Transactional(readOnly = true)
    public RepositoryResponse get(UUID workspaceId, User currentUser) {
        requireMember(workspaceId, currentUser.getId());

        return linkRepository.findById(workspaceId)
                .map(RepositoryResponse::from)
                .orElse(null);
    }

    @Override
    @Transactional
    public RepositoryResponse link(UUID workspaceId, LinkRepositoryRequest request, User currentUser) {
        requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        RepositoryUrls.Parsed parsed = RepositoryUrls.parse(request.url());
        GitHubRepository repository = githubClient.repository(parsed.owner(), parsed.name());

        if (repository.privateRepository()) {
            throw new RepositoryAccessDeniedException(
                    "Private repositories are not supported yet. Make the repository public, "
                            + "or wait for the GitHub connection feature.");
        }

        WorkspaceRepositoryLink link = linkRepository.findById(workspaceId)
                .orElseGet(() -> WorkspaceRepositoryLink.link(
                        workspaceId,
                        repository.owner(),
                        repository.name(),
                        repository.htmlUrl(),
                        repository.defaultBranch(),
                        repository.privateRepository()
                ));

        link.setOwner(repository.owner());
        link.setName(repository.name());
        link.setHtmlUrl(repository.htmlUrl());
        link.setDefaultBranch(repository.defaultBranch());
        link.setPrivateRepository(repository.privateRepository());
        link.setLastSyncedAt(Instant.now());

        linkRepository.saveAndFlush(link);

        // Pinned files belong to the previous repository, so a re-link starts clean.
        contextFileRepository.deleteByIdWorkspaceId(workspaceId);
        treeCache.keySet().removeIf(key -> key.startsWith(cachePrefix(workspaceId)));
        fileCache.keySet().removeIf(key -> key.startsWith(cachePrefix(workspaceId)));

        return RepositoryResponse.from(link);
    }

    @Override
    @Transactional
    public void unlink(UUID workspaceId, User currentUser) {
        requireWorkspace(workspaceId);
        requireTeamLead(workspaceId, currentUser.getId());

        contextFileRepository.deleteByIdWorkspaceId(workspaceId);
        linkRepository.deleteById(workspaceId);
        treeCache.keySet().removeIf(key -> key.startsWith(cachePrefix(workspaceId)));
        fileCache.keySet().removeIf(key -> key.startsWith(cachePrefix(workspaceId)));
    }

    @Override
    @Transactional(readOnly = true)
    public RepositoryTreeResponse tree(UUID workspaceId, String path, User currentUser) {
        requireMember(workspaceId, currentUser.getId());
        WorkspaceRepositoryLink link = requireLink(workspaceId);

        List<Entry> entries = cachedTree(link);
        return directoryListing(entries, normalizeDirectory(path), entries.size() >= RepositoryTreeFilter.MAX_ENTRIES);
    }

    @Override
    @Transactional(readOnly = true)
    public RepositoryFileResponse file(UUID workspaceId, String path, User currentUser) {
        requireMember(workspaceId, currentUser.getId());
        WorkspaceRepositoryLink link = requireLink(workspaceId);

        String normalized = normalizeFile(path);
        Entry entry = requireEntry(cachedTree(link), normalized);

        if (!RepositoryTreeFilter.isTextFile(normalized)) {
            throw new RepositoryFileNotTextException(normalized);
        }
        if (entry.size() > MAX_FILE_BYTES) {
            throw new RepositoryFileTooLargeException(normalized, MAX_FILE_BYTES / 1024);
        }

        byte[] content = cachedFile(link, entry);

        if (content.length > MAX_FILE_BYTES) {
            throw new RepositoryFileTooLargeException(normalized, MAX_FILE_BYTES / 1024);
        }
        if (containsNulByte(content)) {
            throw new RepositoryFileNotTextException(normalized);
        }

        return new RepositoryFileResponse(
                normalized,
                link.getDefaultBranch(),
                content.length,
                new String(content, StandardCharsets.UTF_8)
        );
    }

    @Override
    @Transactional(readOnly = true)
    public AiContextResponse aiContext(UUID workspaceId, User currentUser) {
        requireMember(workspaceId, currentUser.getId());
        requireLink(workspaceId);

        return AiContextResponse.from(contextFileRepository.findByIdWorkspaceIdOrderByIdPathAsc(workspaceId));
    }

    @Override
    @Transactional
    public AiContextResponse updateAiContext(
            UUID workspaceId,
            UpdateAiContextRequest request,
            User currentUser
    ) {
        requireMember(workspaceId, currentUser.getId());
        requireTeamLead(workspaceId, currentUser.getId());
        WorkspaceRepositoryLink link = requireLink(workspaceId);

        List<Entry> entries = cachedTree(link);
        List<WorkspaceAiContextFile> files = new ArrayList<>();
        int totalBytes = 0;

        for (String rawPath : new LinkedHashSet<>(request.paths())) {
            String path = normalizeFile(rawPath);
            Entry entry = requireEntry(entries, path);

            if (!RepositoryTreeFilter.isTextFile(path)) {
                throw new RepositoryFileNotTextException(path);
            }
            totalBytes += entry.size();
            files.add(WorkspaceAiContextFile.create(
                    link,
                    path,
                    entry.sha(),
                    entry.size(),
                    currentUser
            ));
        }

        if (totalBytes > MAX_AI_CONTEXT_BYTES) {
            throw new RepositoryFileTooLargeException("the selected files", MAX_AI_CONTEXT_BYTES / 1024);
        }

        contextFileRepository.deleteByIdWorkspaceId(workspaceId);
        contextFileRepository.saveAllAndFlush(files);

        return AiContextResponse.from(files);
    }

    @Override
    @Transactional(readOnly = true)
    public String aiContextFor(UUID workspaceId, User currentUser) {
        requireMember(workspaceId, currentUser.getId());

        WorkspaceRepositoryLink link = linkRepository.findById(workspaceId).orElse(null);
        if (link == null) {
            return "";
        }

        try {
            List<Entry> entries = cachedTree(link);
            List<RepositoryContextBuilder.ContextFile> files = new ArrayList<>();

            Set<String> pinned = new LinkedHashSet<>();
            for (WorkspaceAiContextFile pinnedFile :
                    contextFileRepository.findByIdWorkspaceIdOrderByIdPathAsc(workspaceId)) {
                pinned.add(pinnedFile.path());
            }

            String readme = entries.stream()
                    .map(Entry::path)
                    .filter(path -> path.equalsIgnoreCase("README.md") || path.equalsIgnoreCase("README"))
                    .findFirst()
                    .orElse(null);

            List<String> ordered = new ArrayList<>();
            if (readme != null) {
                ordered.add(readme);
            }
            ordered.addAll(pinned.stream().filter(path -> !path.equals(readme)).toList());

            for (String path : ordered.stream().limit(MAX_AI_CONTEXT_FILES).toList()) {
                Entry entry = entries.stream()
                        .filter(candidate -> candidate.path().equals(path))
                        .findFirst()
                        .orElse(null);
                if (entry == null || entry.size() > MAX_FILE_BYTES) {
                    continue;
                }
                byte[] content = cachedFile(link, entry);
                if (containsNulByte(content)) {
                    continue;
                }
                files.add(new RepositoryContextBuilder.ContextFile(
                        path,
                        new String(content, StandardCharsets.UTF_8)
                ));
            }

            List<String> treePaths = entries.stream().map(Entry::path).toList();
            return RepositoryContextBuilder.build(
                    link.fullName(),
                    link.getDefaultBranch(),
                    treePaths,
                    files
            );
        } catch (RepositoryNotFoundException | RepositoryAccessDeniedException
                 | RepositoryRateLimitedException | RepositoryUnavailableException ex) {
            log.warn("Repository context unavailable for workspace {}: {}",
                    workspaceId, ex.getMessage());
            return "";
        }
    }

    private RepositoryTreeResponse directoryListing(List<Entry> entries, String directory, boolean truncated) {
        Set<String> directories = new LinkedHashSet<>();
        List<RepositoryTreeResponse.Entry> files = new ArrayList<>();

        String prefix = directory.isEmpty() ? "" : directory + "/";
        for (Entry entry : entries) {
            if (!entry.path().startsWith(prefix)) {
                continue;
            }
            String remainder = entry.path().substring(prefix.length());
            int slash = remainder.indexOf('/');
            if (slash < 0) {
                files.add(new RepositoryTreeResponse.Entry(
                        entry.path(),
                        remainder,
                        "FILE",
                        entry.size()
                ));
            } else {
                directories.add(remainder.substring(0, slash));
            }
        }

        List<RepositoryTreeResponse.Entry> result = new ArrayList<>();
        directories.stream()
                .sorted(Comparator.naturalOrder())
                .forEach(name -> result.add(new RepositoryTreeResponse.Entry(
                        prefix + name,
                        name,
                        "DIRECTORY",
                        0
                )));
        result.addAll(files);

        return new RepositoryTreeResponse(directory, List.copyOf(result), truncated);
    }

    private List<Entry> cachedTree(WorkspaceRepositoryLink link) {
        String key = cachePrefix(link.getWorkspaceId()) + link.getDefaultBranch();
        Cached<List<Entry>> cached = treeCache.get(key);

        if (cached != null && cached.isFresh()) {
            return cached.value();
        }

        List<Entry> entries = RepositoryTreeFilter.filter(
                githubClient.tree(link.getOwner(), link.getName(), link.getDefaultBranch())
        );
        treeCache.put(key, new Cached<>(entries, Instant.now().plus(CACHE_TTL)));
        return entries;
    }

    private byte[] cachedFile(WorkspaceRepositoryLink link, Entry entry) {
        String key = cachePrefix(link.getWorkspaceId()) + entry.sha() + ":" + entry.path();
        Cached<byte[]> cached = fileCache.get(key);

        if (cached != null && cached.isFresh()) {
            return cached.value();
        }

        GitHubFile file = githubClient.file(
                link.getOwner(),
                link.getName(),
                entry.path(),
                link.getDefaultBranch()
        );
        fileCache.put(key, new Cached<>(file.content(), Instant.now().plus(CACHE_TTL)));
        return file.content();
    }

    private Entry requireEntry(List<Entry> entries, String path) {
        return entries.stream()
                .filter(entry -> entry.path().equals(path))
                .findFirst()
                .orElseThrow(() -> new RepositoryNotFoundException(path));
    }

    private static String normalizeDirectory(String path) {
        if (path == null || path.isBlank()) {
            return ROOT;
        }
        return validatePath(path);
    }

    private static String normalizeFile(String path) {
        if (path == null || path.isBlank()) {
            throw new InvalidRepositoryPathException("A repository file path is required");
        }
        return validatePath(path);
    }

    private static String validatePath(String rawPath) {
        String path = rawPath.trim().replace('\\', '/').replaceAll("^/+", "").replaceAll("/+$", "");

        if (path.isEmpty()
                || path.contains("..")
                || path.chars().anyMatch(Character::isISOControl)
                || path.length() > 500) {
            throw new InvalidRepositoryPathException("Invalid repository path");
        }
        return path;
    }

    private static boolean containsNulByte(byte[] content) {
        int limit = Math.min(content.length, 8_000);
        for (int index = 0; index < limit; index++) {
            if (content[index] == 0) {
                return true;
            }
        }
        return false;
    }

    private static String cachePrefix(UUID workspaceId) {
        return workspaceId + ":";
    }

    private void requireWorkspace(UUID workspaceId) {
        workspaceRepository.findById(workspaceId)
                .orElseThrow(() -> new WorkspaceNotFoundException(workspaceId));
    }

    private WorkspaceMember requireMember(UUID workspaceId, UUID userId) {
        return workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspaceId, userId)
                .orElseThrow(() -> new WorkspaceNotFoundException(workspaceId));
    }

    private void requireTeamLead(UUID workspaceId, UUID userId) {
        WorkspaceMember member = requireMember(workspaceId, userId);

        if (member.getRole() != WorkspaceRole.TEAM_LEAD) {
            throw new WorkspaceAccessDeniedException();
        }
    }

    private WorkspaceRepositoryLink requireLink(UUID workspaceId) {
        return linkRepository.findById(workspaceId)
                .orElseThrow(RepositoryNotLinkedException::new);
    }

    private record Cached<T>(T value, Instant expiresAt) {
        boolean isFresh() {
            return Instant.now().isBefore(expiresAt);
        }
    }
}
