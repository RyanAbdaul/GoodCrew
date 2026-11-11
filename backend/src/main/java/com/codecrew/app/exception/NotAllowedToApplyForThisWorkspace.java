package com.codecrew.app.exception;

public class NotAllowedToApplyForThisWorkspace extends RuntimeException {

    public NotAllowedToApplyForThisWorkspace() {
        super("Cannot apply for this workspace. Please try again later");
    }
}
