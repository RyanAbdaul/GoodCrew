package com.codecrew.app.exception;

public class RepositoryNotFoundException extends RuntimeException {

    public RepositoryNotFoundException(String receiver) {
        super("GitHub repository " + receiver + " was not found or is not public");
    }
}
