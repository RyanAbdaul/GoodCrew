package com.codecrew.app.repository;

import com.codecrew.app.entity.ChatMessage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface ChatRepository extends JpaRepository<ChatMessage, UUID> {

    @EntityGraph(attributePaths = "sender")
    Page<ChatMessage> findByWorkspaceId(UUID workspaceId, Pageable pageable);

    @EntityGraph(attributePaths = "sender")
    Optional<ChatMessage> findByIdAndWorkspaceId(UUID id, UUID workspaceId);
}
