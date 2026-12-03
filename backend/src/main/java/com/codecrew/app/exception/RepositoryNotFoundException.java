package com.codecrew.app.exception;

public class RepositoryNotFoundException extends RuntimeException {

    public RepositoryNotFoundException(String receiver) {
        super("GitHub repository " + receiver + " was not found or is not public");
    }

    /** For linking: points the Team Lead at the GitHub App install page for private repos. */
    public RepositoryNotFoundException(String receiver, String installUrl) {
        super("GitHub repository " + receiver + " was not found. If it is private, install the "
                + "GoodCrew GitHub App on it (" + installUrl + "), then link it again.");
    }
}
