package com.codecrew.app.dto.repository.response;

import com.codecrew.app.entity.WorkspaceAiContextFile;

import java.util.List;

public record AiContextResponse(
        List<File> files,
        int totalBytes,
        int estimatedTokens
) {

    public static AiContextResponse from(List<WorkspaceAiContextFile> files) {
        List<File> mapped = files.stream()
                .map(file -> new File(file.path(), file.getSizeBytes()))
                .toList();
        int totalBytes = mapped.stream().mapToInt(File::sizeBytes).sum();

        return new AiContextResponse(mapped, totalBytes, totalBytes / 4);
    }

    public record File(String path, int sizeBytes) {
    }
}
