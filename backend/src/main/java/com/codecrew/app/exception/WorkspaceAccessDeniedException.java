package com.codecrew.app.exception;

public class WorkspaceAccessDeniedException extends RuntimeException {

    public WorkspaceAccessDeniedException() {
        super("Only a team lead of this workspace can perform this action");
    }

    public WorkspaceAccessDeniedException(String message) {
        super(message);
    }
}
