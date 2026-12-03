package com.codecrew.app.service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import static org.junit.jupiter.api.Assertions.assertFalse;
import com.codecrew.app.client.GitHubRepositoryClient;
import com.codecrew.app.client.GitHubRepositoryClient.GitHubFile;
import com.codecrew.app.client.GitHubRepositoryClient.GitHubRepository;
import com.codecrew.app.client.GitHubRepositoryClient.GitHubTreeEntry;
import com.codecrew.app.dto.repository.request.LinkRepositoryRequest;
import com.codecrew.app.dto.repository.request.UpdateAiContextRequest;
import com.codecrew.app.dto.repository.response.RepositoryResponse;
import com.codecrew.app.dto.repository.response.RepositoryTreeResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.entity.Workspace;
import com.codecrew.app.entity.WorkspaceAiContextFile;
import com.codecrew.app.entity.WorkspaceMember;
import com.codecrew.app.entity.WorkspaceRepositoryLink;
import com.codecrew.app.entity.WorkspaceRole;
import com.codecrew.app.exception.InvalidRepositoryPathException;
import com.codecrew.app.exception.RepositoryAccessDeniedException;
import com.codecrew.app.exception.RepositoryFileNotTextException;
import com.codecrew.app.exception.RepositoryNotFoundException;
import com.codecrew.app.exception.WorkspaceAccessDeniedException;
import com.codecrew.app.exception.WorkspaceNotFoundException;
import com.codecrew.app.repository.WorkspaceAiContextFileRepository;
import com.codecrew.app.repository.WorkspaceMemberRepository;
import com.codecrew.app.repository.WorkspaceRepository;
import com.codecrew.app.repository.WorkspaceRepositoryLinkRepository;
import com.codecrew.app.service.impl.RepositoryServiceImpl;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RepositoryServiceImplTest {

    @Mock
    private WorkspaceRepository workspaceRepository;

    @Mock
    private WorkspaceMemberRepository workspaceMemberRepository;

    @Mock
    private WorkspaceRepositoryLinkRepository linkRepository;

    @Mock
    private WorkspaceAiContextFileRepository contextFileRepository;

    @Mock
    private GitHubRepositoryClient githubClient;

    @InjectMocks
    private RepositoryServiceImpl service;

    @Test
    void linksAPublicRepository() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.empty());
        when(githubClient.repository("owner", "repo")).thenReturn(
                new GitHubRepository("owner", "repo", "owner/repo",
                        "https://github.com/owner/repo", "main", false));

        // Act
        RepositoryResponse response = service.link(
                workspace.getId(),
                new LinkRepositoryRequest("https://github.com/owner/repo"),
                lead
        );

        // Assert
        assertEquals("owner", response.owner());
        assertEquals("main", response.defaultBranch());
        verify(linkRepository).saveAndFlush(any(WorkspaceRepositoryLink.class));
    }

    @Test
    void linksAPrivateRepositoryTheServerCanRead() {
        // Arrange: GitHub only returns a private repo when the GitHub App is installed on it.
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.empty());
        when(githubClient.repository("owner", "secret")).thenReturn(
                new GitHubRepository("owner", "secret", "owner/secret",
                        "https://github.com/owner/secret", "main", true));

        // Act
        RepositoryResponse response = service.link(
                workspace.getId(),
                new LinkRepositoryRequest("https://github.com/owner/secret"),
                lead
        );

        // Assert
        assertTrue(response.privateRepository());
        verify(linkRepository).saveAndFlush(any(WorkspaceRepositoryLink.class));
    }

    @Test
    void pointsToTheGitHubAppWhenARepositoryIsNotVisible() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(githubClient.repository("owner", "secret"))
                .thenThrow(new RepositoryNotFoundException("requested repository or file"));
        when(githubClient.appInstallUrl())
                .thenReturn(Optional.of("https://github.com/apps/connect-repo/installations/new"));

        // Act
        RepositoryNotFoundException ex = assertThrows(RepositoryNotFoundException.class, () -> service.link(
                workspace.getId(),
                new LinkRepositoryRequest("https://github.com/owner/secret"),
                lead
        ));

        // Assert
        assertTrue(ex.getMessage().contains("owner/secret"));
        assertTrue(ex.getMessage().contains("https://github.com/apps/connect-repo/installations/new"));
        verify(linkRepository, never()).saveAndFlush(any());
    }

    @Test
    void rejectsAUserWhoIsNotAMember() {
        // Arrange
        User outsider = user("Grace");
        Workspace workspace = workspace(user("Ada"));
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.getId(), outsider.getId())).thenReturn(Optional.empty());

        // Act + Assert
        assertThrows(WorkspaceNotFoundException.class, () -> service.link(
                workspace.getId(),
                new LinkRepositoryRequest("https://github.com/owner/repo"),
                outsider
        ));
    }

    @Test
    void rejectsAMemberWhoIsNotATeamLead() {
        // Arrange
        User member = user("Grace");
        Workspace workspace = workspace(user("Ada"));
        when(workspaceRepository.findById(workspace.getId())).thenReturn(Optional.of(workspace));
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(
                workspace.getId(), member.getId()))
                .thenReturn(Optional.of(WorkspaceMember.create(
                        workspace, member, WorkspaceRole.FRONTEND_DEVELOPER)));

        // Act + Assert
        assertThrows(WorkspaceAccessDeniedException.class, () -> service.link(
                workspace.getId(),
                new LinkRepositoryRequest("https://github.com/owner/repo"),
                member
        ));
    }

    @Test
    void listsDirectoriesBeforeFiles() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceRepositoryLink link = link(workspace);
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.of(link));
        when(githubClient.tree("owner", "repo", "main")).thenReturn(List.of(
                tree("README.md", 40),
                tree("src/App.tsx", 120)
        ));

        // Act
        RepositoryTreeResponse response = service.tree(workspace.getId(), "", lead);

        // Assert
        assertEquals(2, response.entries().size());
        assertEquals("src", response.entries().get(0).name());
        assertEquals("DIRECTORY", response.entries().get(0).type());
        assertEquals("README.md", response.entries().get(1).name());
        assertEquals("FILE", response.entries().get(1).type());
    }

    @Test
    void cachesTheRepositoryTree() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.of(link(workspace)));
        when(githubClient.tree("owner", "repo", "main")).thenReturn(List.of(tree("README.md", 10)));

        // Act
        service.tree(workspace.getId(), "", lead);
        service.tree(workspace.getId(), "", lead);

        // Assert
        verify(githubClient, times(1)).tree("owner", "repo", "main");
    }

    @Test
    void refusesToReadABinaryFile() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.of(link(workspace)));
        when(githubClient.tree("owner", "repo", "main")).thenReturn(List.of(tree("logo.png", 90)));

        // Act + Assert
        assertThrows(RepositoryFileNotTextException.class,
                () -> service.file(workspace.getId(), "logo.png", lead));
    }

    @Test
    void refusesToReadAPathThatEscapesTheRepository() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.of(link(workspace)));

        // Act + Assert
        assertThrows(InvalidRepositoryPathException.class,
                () -> service.file(workspace.getId(), "../secrets.txt", lead));
    }

    @Test
    void refusesToReadAPathThatIsNotInTheTree() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.of(link(workspace)));
        when(githubClient.tree("owner", "repo", "main")).thenReturn(List.of(tree("README.md", 10)));

        // Act + Assert
        assertThrows(RepositoryNotFoundException.class,
                () -> service.file(workspace.getId(), "src/missing.ts", lead));
    }

    @Test
    void returnsAnEmptyContextWhenNoRepositoryIsLinked() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.empty());

        // Act
        String context = service.aiContextFor(workspace.getId(), lead);

        // Assert
        assertEquals("", context);
    }

    @Test
    void buildsContextFromTheWholeRepositoryWithPinnedFilesFirst() throws Exception {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        WorkspaceRepositoryLink link = link(workspace);
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.of(link));
        when(githubClient.tree("owner", "repo", "main")).thenReturn(List.of(
                tree("README.md", 20),
                tree("src/App.tsx", 20),
                tree("src/api.ts", 20),
                tree("logo.png", 20),
                tree("node_modules/lib/index.js", 20)
        ));
        when(contextFileRepository.findByIdWorkspaceIdOrderByIdPathAsc(workspace.getId()))
                .thenReturn(List.of(WorkspaceAiContextFile.create(link, "src/api.ts", "sha-api", 20, lead)));
        when(githubClient.zipball("owner", "repo", "main")).thenReturn(zip(Map.of(
                "README.md", "# Repo",
                "src/App.tsx", "export const App = 1",
                "src/api.ts", "export const api = 2",
                "logo.png", "PNG\0binary",
                "node_modules/lib/index.js", "ignored dependency"
        )));

        // Act
        String context = service.aiContextFor(workspace.getId(), lead);

        // Assert
        assertTrue(context.contains("owner/repo"));
        assertTrue(context.contains("# Repo"));
        assertTrue(context.contains("export const App = 1"));
        assertTrue(context.contains("<file_tree>"));
        assertTrue(context.indexOf("export const api = 2") < context.indexOf("export const App = 1"),
                "pinned files come before the rest of the repository");
        assertFalse(context.contains("binary"));
        assertFalse(context.contains("ignored dependency"));
        verify(githubClient, never()).file(any(), any(), any(), any());
    }

    @Test
    void rejectsPinningAFileThatDoesNotExist() {
        // Arrange
        User lead = user("Ada");
        Workspace workspace = workspace(lead);
        stubMember(workspace, lead, WorkspaceRole.TEAM_LEAD);
        when(linkRepository.findById(workspace.getId())).thenReturn(Optional.of(link(workspace)));
        when(githubClient.tree("owner", "repo", "main")).thenReturn(List.of(tree("README.md", 10)));

        // Act + Assert
        assertThrows(RepositoryNotFoundException.class, () -> service.updateAiContext(
                workspace.getId(),
                new UpdateAiContextRequest(List.of("missing.md")),
                lead
        ));
        verify(contextFileRepository, never()).saveAllAndFlush(any());
    }

    private void stubMember(Workspace workspace, User user, WorkspaceRole role) {
        when(workspaceMemberRepository.findByIdWorkspaceIdAndIdUserId(workspace.getId(), user.getId()))
                .thenReturn(Optional.of(WorkspaceMember.create(workspace, user, role)));
    }

    private User user(String name) {
        User user = User.create(name, name.toLowerCase() + "@example.com", "hash");
        user.setId(UUID.randomUUID());
        return user;
    }

    private Workspace workspace(User owner) {
        Workspace workspace = Workspace.create("Crew", "Description", null, owner);
        workspace.setId(UUID.randomUUID());
        return workspace;
    }

    private WorkspaceRepositoryLink link(Workspace workspace) {
        return WorkspaceRepositoryLink.link(
                workspace.getId(),
                "owner",
                "repo",
                "https://github.com/owner/repo",
                "main",
                false
        );
    }

    /** A zip shaped like GitHub's zipball: everything inside one top-level folder. */
    private static byte[] zip(Map<String, String> files) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream out = new ZipOutputStream(bytes)) {
            out.putNextEntry(new ZipEntry("owner-repo-abc123/"));
            out.closeEntry();
            for (Map.Entry<String, String> file : files.entrySet()) {
                out.putNextEntry(new ZipEntry("owner-repo-abc123/" + file.getKey()));
                out.write(file.getValue().getBytes(StandardCharsets.UTF_8));
                out.closeEntry();
            }
        }
        return bytes.toByteArray();
    }

    private GitHubTreeEntry tree(String path, int size) {
        return new GitHubTreeEntry(path, "blob", "sha-" + path, size);
    }
}
