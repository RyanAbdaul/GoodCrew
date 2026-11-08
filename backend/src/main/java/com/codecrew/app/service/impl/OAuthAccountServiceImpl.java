package com.codecrew.app.service.impl;

import com.codecrew.app.entity.User;
import com.codecrew.app.exception.OAuthAccountLinkException;
import com.codecrew.app.repository.UserRepository;
import com.codecrew.app.service.OAuthAccountService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class OAuthAccountServiceImpl implements OAuthAccountService {

    private final UserRepository userRepository;

    @Override
    @Transactional
    public User linkOrCreate(String provider, String providerId, String name, String email) {
        String normalizedEmail = email.trim().toLowerCase(Locale.ROOT);

        return userRepository.findByEmailIgnoreCase(normalizedEmail)
                .map(existing -> linkExisting(existing, provider, providerId))
                .orElseGet(() -> userRepository.save(
                        User.createOAuth(name.trim(), normalizedEmail, provider, providerId)
                ));
    }

    private User linkExisting(User user, String provider, String providerId) {
        if (user.getOauthProvider() == null) {
            user.setOauthProvider(provider);
            user.setOauthProviderId(providerId);
            return userRepository.saveAndFlush(user);
        }

        boolean sameIdentity = user.getOauthProvider().equals(provider)
                && providerId.equals(user.getOauthProviderId());

        if (!sameIdentity) {
            throw new OAuthAccountLinkException(
                    "This email is already linked to a different OAuth identity"
            );
        }

        return user;
    }
}
