package com.codecrew.app.exception;

public class ApplicantWorkspaceLimitExceededException extends RuntimeException {

    public ApplicantWorkspaceLimitExceededException() {
        super("Applicant cannot belong to more than 3 workspaces");
    }
}
