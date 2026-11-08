package com.codecrew.app.exception;

public class WorkspaceDeletionBlockedException extends RuntimeException {

    public WorkspaceDeletionBlockedException() {
        super("This workspace has been active for more than 21 days and has recent activity, "
                + "so it cannot be deleted");
    }
}
