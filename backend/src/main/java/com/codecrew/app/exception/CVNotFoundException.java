package com.codecrew.app.exception;

import java.util.UUID;

public class CVNotFoundException extends RuntimeException {

    public CVNotFoundException(UUID applicationId) {
        super("CV for application with id " + applicationId + " does not exist");
    }
}
