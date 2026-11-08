package com.codecrew.app.controller;

import com.codecrew.app.TestcontainersConfiguration;
import com.codecrew.app.dto.auth.response.AuthResponse;
import com.codecrew.app.dto.user.response.UserResponse;
import com.codecrew.app.entity.User;
import com.codecrew.app.security.oauth.OAuthCodeStore;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@Import(TestcontainersConfiguration.class)
@SpringBootTest
@AutoConfigureMockMvc
class OAuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private OAuthCodeStore codeStore;

    @Test
    void redirectsToGitHubWithAStateParameter() throws Exception {
        // Act / Assert
        mockMvc.perform(get("/oauth2/authorization/github"))
                .andExpect(status().isFound())
                .andExpect(header().string("Location", containsString("github.com/login/oauth/authorize")))
                .andExpect(header().string("Location", containsString("state=")));
    }

    @Test
    void exchangesASignInCodeForTokens() throws Exception {
        // Arrange
        String code = codeStore.issue(tokens());

        // Act / Assert
        mockMvc.perform(post("/api/v1/auth/oauth/exchange")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code": "%s"}
                                """.formatted(code)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.accessToken").value("access-token"))
                .andExpect(jsonPath("$.refreshToken").value("refresh-token"))
                .andExpect(jsonPath("$.user.email").value("oauth-user@example.com"));
    }

    @Test
    void rejectsAnAlreadyUsedCode() throws Exception {
        // Arrange
        String code = codeStore.issue(tokens());
        String body = """
                {"code": "%s"}
                """.formatted(code);
        mockMvc.perform(post("/api/v1/auth/oauth/exchange")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());

        // Act / Assert
        mockMvc.perform(post("/api/v1/auth/oauth/exchange")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void rejectsBlankCodes() throws Exception {
        // Act / Assert
        mockMvc.perform(post("/api/v1/auth/oauth/exchange")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code": "   "}
                                """))
                .andExpect(status().isBadRequest());
    }

    private AuthResponse tokens() {
        User user = User.create("Ada Lovelace", "oauth-user@example.com", "hash");
        user.setId(UUID.randomUUID());
        return AuthResponse.of(
                "access-token",
                "refresh-token",
                900,
                604800,
                UserResponse.from(user)
        );
    }
}
