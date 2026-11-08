package com.codecrew.app.dto.user.response;

import com.codecrew.app.entity.Role;
import com.codecrew.app.entity.User;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

public record UserResponse(UUID id, String name, String email, Set<String> roles) {

    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getRoles().stream()
                        .map(Role::name)
                        .collect(Collectors.toCollection(LinkedHashSet::new))
        );
    }
}
