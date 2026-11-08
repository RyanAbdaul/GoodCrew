package com.codecrew.app.exception;

public class ChatMessageAccessDeniedException extends RuntimeException {

    public ChatMessageAccessDeniedException(String message) {
        super(message);
    }
}
