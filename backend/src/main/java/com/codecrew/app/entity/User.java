package com.codecrew.app.entity;


import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.UuidGenerator;
import org.jspecify.annotations.Nullable;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.Instant;
import java.util.*;

@Entity
@Getter
@Setter
@Table(name = "users", schema = "identity")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class User implements UserDetails {


    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    @Column(name = "user_id", nullable = false)
    private UUID id;

    @Column(name = "name", nullable = false, length = 60)
    private String name;


    @Column(name = "email", nullable = false, unique = true, length = 320)
    private String email;


    @Column(name = "password_hash", length = 255)
    private String passwordHash;

    /** OAuth provider id (currently only {@code github}); null for password accounts. */
    @Column(name = "oauth_provider", length = 32)
    private String oauthProvider;

    /** The provider's stable user id, for example a GitHub numeric id. */
    @Column(name = "oauth_provider_id", length = 64)
    private String oauthProviderId;


    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_roles", schema = "identity", joinColumns = @JoinColumn(name = "user_id"))
    @Enumerated(EnumType.STRING)
    @Column(name = "role", nullable = false, length = 32)
    private Set<Role> roles = new HashSet<>();

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;


    public static User create(String name, String email, String passwordHash) {
        User user = new User();
        user.name = name;
        user.email = email;
        user.passwordHash = passwordHash;
        user.roles = new HashSet<>(Set.of(Role.ROLE_USER));
        return user;
    }

    /**
     * Creates an account backed by an OAuth provider. Such an account has no password and
     * therefore cannot sign in through {@code /auth/login}.
     */
    public static User createOAuth(
            String name,
            String email,
            String oauthProvider,
            String oauthProviderId
    ) {
        User user = new User();
        user.name = name;
        user.email = email;
        user.passwordHash = null;
        user.roles = new HashSet<>(Set.of(Role.ROLE_USER));
        user.oauthProvider = oauthProvider;
        user.oauthProviderId = oauthProviderId;
        return user;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return roles.stream()
                .map(role -> new SimpleGrantedAuthority(role.name()))
                .toList();
    }

    @Override
    public @Nullable String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return email;
    }
}
