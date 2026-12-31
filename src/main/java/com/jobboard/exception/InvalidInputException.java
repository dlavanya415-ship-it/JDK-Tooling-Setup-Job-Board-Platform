package com.jobboard.exception;

/**
 * Explicit domain exception raised when external input or configuration fails validation.
 * Messages are constructed safely without echoing raw untrusted payloads or control characters.
 */
public final class InvalidInputException extends RuntimeException {

    private final String field;
    private final String errorCode;

    public InvalidInputException(String field, String errorCode, String message) {
        super(message);
        this.field = field;
        this.errorCode = errorCode;
    }

    public String getField() {
        return field;
    }

    public String getErrorCode() {
        return errorCode;
    }
}
