package com.codecrew.app.dto.repository.response;

import java.util.List;

public record RepositoryTreeResponse(
        String path,
        List<Entry> entries,
        boolean truncated
) {

    public record Entry(String path, String name, String type, int size) {
    }
}
