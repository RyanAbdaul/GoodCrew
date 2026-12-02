package com.codecrew.app.exception;

public class RepositoryNotLinkedException extends RuntimeException {

    public RepositoryNotLinkedException() {
        super("This workspace does not have a linked repository yet");
    }
}
