package com.codecrew.app.service;

import com.codecrew.app.entity.User;

import java.util.UUID;

public interface CrewAiService {

    String chat(UUID workspaceId, String conversationId, String userPrompt, User currentUser);
}
