package com.codecrew.app.service;

import com.codecrew.app.entity.User;

public interface OAuthAccountService {

    /**
     * Links an OAuth identity to the account with the same email, or creates a password-less
     * account when no local user exists yet.
     */
    User linkOrCreate(String provider, String providerId, String name, String email);
}
