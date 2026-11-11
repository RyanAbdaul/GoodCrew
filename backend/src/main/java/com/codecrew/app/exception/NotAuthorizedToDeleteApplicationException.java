package com.codecrew.app.exception;

import java.util.UUID;

public class NotAuthorizedToDeleteApplicationException extends RuntimeException {

    public NotAuthorizedToDeleteApplicationException() {
        super("You are not authorized to delete this application");
    }
}
