package com.codecrew.app.exception;

public class WorkspaceMemberLimitExceededException extends RuntimeException {

    public WorkspaceMemberLimitExceededException() {
        super("A workspace can have at most 5 members");
    }
}
