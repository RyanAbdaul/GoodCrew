package com.codecrew.app.exception;

public class RepositoryFileNotTextException extends RuntimeException {

    public RepositoryFileNotTextException(String path) {
        super("Repository file " + path + " is not a text file");
    }
}
