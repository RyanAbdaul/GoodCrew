package com.codecrew.app.exception;

import java.util.UUID;

public class ApprovalAlreadyRecordedException extends RuntimeException {

    public ApprovalAlreadyRecordedException(UUID requestId) {
        super("You have already voted on removal request " + requestId);
    }
}
