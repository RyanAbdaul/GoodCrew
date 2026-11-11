package com.codecrew.app.exception;

import java.util.UUID;

public class ApplicationNotExistException extends RuntimeException {

    public ApplicationNotExistException(UUID applicationId) {
        super("Application with id " + applicationId + " does not exist");
    }
}
