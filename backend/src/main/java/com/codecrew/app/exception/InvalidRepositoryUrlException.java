package com.codecrew.app.exception;

public class InvalidRepositoryUrlException extends RuntimeException {

    public InvalidRepositoryUrlException(String message) {
        super(message);
    }
}
