package com.codecrew.app.security.oauth;

import com.codecrew.app.config.OAuthProperties;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationFailureHandler;
import org.springframework.stereotype.Component;

/**
 * Sends GitHub login failures back to the SPA instead of rendering a Whitelabel error page.
 */
@Component
public class OAuth2LoginFailureHandler extends SimpleUrlAuthenticationFailureHandler {

    public OAuth2LoginFailureHandler(OAuthProperties properties) {
        super(properties.frontendFailureUrl() + "?error=oauth_failed");
    }
}
