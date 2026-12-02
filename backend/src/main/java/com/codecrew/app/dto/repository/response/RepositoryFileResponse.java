package com.codecrew.app.dto.repository.response;

public record RepositoryFileResponse(
        String path,
        String ref,
        int sizeBytes,
        String content
) {
}
