package com.codecrew.app.exception;

public class LastTeamLeadException extends RuntimeException {

    public LastTeamLeadException() {
        super("A workspace must always have at least one team lead");
    }
}
