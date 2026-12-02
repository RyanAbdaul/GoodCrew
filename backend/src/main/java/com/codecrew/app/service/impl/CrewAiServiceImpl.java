package com.codecrew.app.service.impl;

import com.codecrew.app.config.ChatClientConfig;
import com.codecrew.app.entity.User;
import com.codecrew.app.service.CrewAiService;
import com.codecrew.app.service.RepositoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.memory.ChatMemory;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CrewAiServiceImpl implements CrewAiService {

    private final ChatClient chatClient;
    private final RepositoryService repositoryService;

    @Override
    public String chat(UUID workspaceId, String conversationId, String userPrompt, User currentUser) {
        // Authorizes the caller and returns "" when the workspace has no repository.
        String repositoryContext = repositoryService.aiContextFor(workspaceId, currentUser);

        String systemPrompt = repositoryContext.isBlank()
                ? ChatClientConfig.DEFAULT_SYSTEM_PROMPT
                : ChatClientConfig.DEFAULT_SYSTEM_PROMPT + "\n\n" + repositoryContext;

        return chatClient.prompt()
                .system(systemPrompt)
                .user(userPrompt)
                .advisors(advisor -> advisor.param(
                        ChatMemory.CONVERSATION_ID,
                        conversationId
                ))
                .call()
                .content();
    }
}
