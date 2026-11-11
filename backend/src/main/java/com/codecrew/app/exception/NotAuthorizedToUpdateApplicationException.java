package com.codecrew.app.exception;

public class NotAuthorizedToUpdateApplicationException extends RuntimeException {

    public NotAuthorizedToUpdateApplicationException() {
        super("You are not authorized to update this application");
    }
}
