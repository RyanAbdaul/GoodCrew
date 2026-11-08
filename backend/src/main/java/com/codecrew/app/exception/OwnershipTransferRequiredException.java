package com.codecrew.app.exception;

public class OwnershipTransferRequiredException extends RuntimeException {

    public OwnershipTransferRequiredException() {
        super("The workspace owner must transfer ownership before leaving or changing their role");
    }
}
