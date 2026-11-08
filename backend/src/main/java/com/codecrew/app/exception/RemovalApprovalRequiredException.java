package com.codecrew.app.exception;

public class RemovalApprovalRequiredException extends RuntimeException {

    public RemovalApprovalRequiredException() {
        super("This workspace has multiple team leads, so member removal requires team lead approval");
    }
}
