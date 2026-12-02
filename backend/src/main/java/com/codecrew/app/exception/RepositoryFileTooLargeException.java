package com.codecrew.app.exception;

public class RepositoryFileTooLargeException extends RuntimeException {

    public RepositoryFileTooLargeException(String path, int maxKb) {
        super("Repository file " + path + " is larger than " + maxKb + " KB");
    }
}
