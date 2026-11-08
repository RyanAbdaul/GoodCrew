package com.codecrew.app.security.oauth;

import com.codecrew.app.entity.User;
import com.codecrew.app.exception.OAuthAccountLinkException;
import com.codecrew.app.service.OAuthAccountService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.Map;

/**
 * Resolves the GitHub identity to a local {@link User} and exposes its id to the success
 * handler through the {@value #LOCAL_USER_ID_ATTRIBUTE} attribute.
 */
@Slf4j
@Component
public class GitHubOAuth2UserService implements OAuth2UserService<OAuth2UserRequest, OAuth2User> {

    public static final String LOCAL_USER_ID_ATTRIBUTE = "local_user_id";
    static final String PROVIDER = "github";

    private final GitHubEmailClient emailClient;
    private final OAuthAccountService accountService;
    private final OAuth2UserService<OAuth2UserRequest, OAuth2User> githubUserLoader;

    @Autowired
    public GitHubOAuth2UserService(
            GitHubEmailClient emailClient,
            OAuthAccountService accountService
    ) {
        this(emailClient, accountService, new DefaultOAuth2UserService());
    }

    GitHubOAuth2UserService(
            GitHubEmailClient emailClient,
            OAuthAccountService accountService,
            OAuth2UserService<OAuth2UserRequest, OAuth2User> githubUserLoader
    ) {
        this.emailClient = emailClient;
        this.accountService = accountService;
        this.githubUserLoader = githubUserLoader;
    }

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User githubUser = githubUserLoader.loadUser(userRequest);

        String providerId = String.valueOf(githubUser.getAttributes().get("id"));
        String email = resolveEmail(userRequest, githubUser);
        String name = resolveName(githubUser);

        User user;
        try {
            user = accountService.linkOrCreate(PROVIDER, providerId, name, email);
        } catch (OAuthAccountLinkException ex) {
            throw new OAuth2AuthenticationException(
                    new OAuth2Error("account_conflict", ex.getMessage(), null),
                    ex
            );
        }

        Map<String, Object> attributes = new HashMap<>(githubUser.getAttributes());
        attributes.put(LOCAL_USER_ID_ATTRIBUTE, user.getId().toString());

        return new DefaultOAuth2User(githubUser.getAuthorities(), attributes, "id");
    }

    private String resolveEmail(OAuth2UserRequest userRequest, OAuth2User githubUser) {
        Object email = githubUser.getAttribute("email");

        if (email instanceof String value && !value.isBlank()) {
            return value;
        }

        return emailClient.primaryVerifiedEmail(userRequest.getAccessToken().getTokenValue())
                .orElseThrow(() -> new OAuth2AuthenticationException(
                        new OAuth2Error(
                                "email_not_found",
                                "The GitHub account has no verified email address",
                                null
                        )
                ));
    }

    private String resolveName(OAuth2User githubUser) {
        Object name = githubUser.getAttribute("name");
        if (name instanceof String value && !value.isBlank()) {
            return value;
        }

        Object login = githubUser.getAttribute("login");
        if (login instanceof String value && !value.isBlank()) {
            return value;
        }

        return "GitHub user";
    }
}
