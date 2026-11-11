package com.codecrew.app.exception;

public class InvalidCvFileException extends RuntimeException {

    public InvalidCvFileException() {
        super("CV must be a non-empty PDF, DOC, or DOCX file no larger than 5 MB");
    }
}
