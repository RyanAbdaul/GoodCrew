package com.codecrew.app.exception;

import com.codecrew.app.dto.common.ApiError;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.LinkedHashMap;
import java.util.Map;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(EmailAlreadyExistsException.class)
    ResponseEntity<ApiError> handleEmailAlreadyExists(
            EmailAlreadyExistsException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiError.of(HttpStatus.CONFLICT, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(InvalidTokenException.class)
    ResponseEntity<ApiError> handleInvalidToken(
            InvalidTokenException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(ApiError.of(HttpStatus.UNAUTHORIZED, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler({WorkspaceNotFoundException.class, UserNotFoundException.class,
            WorkspaceMemberNotFoundException.class, RemovalRequestNotFoundException.class,
            ChatMessageNotFoundException.class, ApplicationNotExistException.class,
            CVNotFoundException.class})
    ResponseEntity<ApiError> handleNotFound(RuntimeException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiError.of(HttpStatus.NOT_FOUND, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler({NotAuthorizedToDeleteApplicationException.class,
            NotAuthorizedToUpdateApplicationException.class})
    ResponseEntity<ApiError> handleApplicationAuthorization(RuntimeException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiError.of(HttpStatus.FORBIDDEN, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(NotAllowedToApplyForThisWorkspace.class)
    ResponseEntity<ApiError> handleApplicationConflict(RuntimeException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiError.of(HttpStatus.CONFLICT, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler({WorkspaceAccessDeniedException.class, ChatMessageAccessDeniedException.class,
            AccessDeniedException.class})
    ResponseEntity<ApiError> handleWorkspaceAccessDenied(
            RuntimeException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiError.of(HttpStatus.FORBIDDEN, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler({WorkspaceMemberAlreadyExistsException.class,
            WorkspaceMemberLimitExceededException.class, LastTeamLeadException.class,
            OwnershipTransferRequiredException.class, OwnershipTargetNotEligibleException.class,
            LeadManagementNotAllowedException.class, WorkspaceDeletionBlockedException.class,
            RemovalApprovalRequiredException.class, DuplicateRemovalRequestException.class,
            RemovalRequestResolvedException.class, ApprovalAlreadyRecordedException.class,
            ApplicantWorkspaceLimitExceededException.class})
    ResponseEntity<ApiError> handleWorkspaceConflict(RuntimeException ex, HttpServletRequest request) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiError.of(HttpStatus.CONFLICT, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(InvalidChatMessageException.class)
    ResponseEntity<ApiError> handleInvalidChatMessage(
            InvalidChatMessageException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest()
                .body(ApiError.of(HttpStatus.BAD_REQUEST, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    ResponseEntity<ApiError> handleTypeMismatch(
            MethodArgumentTypeMismatchException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest()
                .body(ApiError.of(HttpStatus.BAD_REQUEST,
                        "Parameter '" + ex.getName() + "' has an invalid value",
                        request.getRequestURI(), null));
    }

    @ExceptionHandler(AuthenticationException.class)
    ResponseEntity<ApiError> handleAuthentication(
            AuthenticationException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(ApiError.of(HttpStatus.UNAUTHORIZED,
                        "Invalid email or password", request.getRequestURI(), null));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiError> handleValidation(
            MethodArgumentNotValidException ex,
            HttpServletRequest request
    ) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError fieldError : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(fieldError.getField(), fieldError.getDefaultMessage());
        }

        return ResponseEntity.badRequest()
                .body(ApiError.of(HttpStatus.BAD_REQUEST,
                        "Request validation failed", request.getRequestURI(), fieldErrors));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ApiError> handleUnreadableBody(
            HttpMessageNotReadableException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest()
                .body(ApiError.of(HttpStatus.BAD_REQUEST,
                        "Request body is missing or is not valid JSON", request.getRequestURI(), null));
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ApiError> handleNotFound(
            NoResourceFoundException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiError.of(HttpStatus.NOT_FOUND,
                        "The requested resource does not exist", request.getRequestURI(), null));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<ApiError> handleMethodNotAllowed(
            HttpRequestMethodNotSupportedException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED)
                .body(ApiError.of(HttpStatus.METHOD_NOT_ALLOWED,
                        "HTTP method " + ex.getMethod() + " is not supported for this endpoint",
                        request.getRequestURI(), null));
    }

    @ExceptionHandler(InvalidCvFileException.class)
    ResponseEntity<ApiError> handleInvalidCv(
            InvalidCvFileException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest()
                .body(ApiError.of(HttpStatus.BAD_REQUEST, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    ResponseEntity<ApiError> handleMissingMultipartPart(
            MissingServletRequestPartException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest()
                .body(ApiError.of(HttpStatus.BAD_REQUEST,
                        ex.getRequestPartName() + " must not be null",
                        request.getRequestURI(), null));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    ResponseEntity<ApiError> handleMaxUploadSize(
            MaxUploadSizeExceededException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(ApiError.of(HttpStatus.PAYLOAD_TOO_LARGE,
                        "CV must be 5 MB or smaller",
                        request.getRequestURI(), null));
    }

    @ExceptionHandler({InvalidRepositoryUrlException.class, InvalidRepositoryPathException.class})
    ResponseEntity<ApiError> handleInvalidRepositoryInput(
            RuntimeException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.badRequest()
                .body(ApiError.of(HttpStatus.BAD_REQUEST, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(RepositoryNotFoundException.class)
    ResponseEntity<ApiError> handleRepositoryNotFound(
            RepositoryNotFoundException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(ApiError.of(HttpStatus.NOT_FOUND, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(RepositoryAccessDeniedException.class)
    ResponseEntity<ApiError> handleRepositoryAccessDenied(
            RepositoryAccessDeniedException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(ApiError.of(HttpStatus.FORBIDDEN, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(RepositoryNotLinkedException.class)
    ResponseEntity<ApiError> handleRepositoryNotLinked(
            RepositoryNotLinkedException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(ApiError.of(HttpStatus.CONFLICT, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(RepositoryRateLimitedException.class)
    ResponseEntity<ApiError> handleRepositoryRateLimited(
            RepositoryRateLimitedException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body(ApiError.of(HttpStatus.TOO_MANY_REQUESTS, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(RepositoryFileTooLargeException.class)
    ResponseEntity<ApiError> handleRepositoryFileTooLarge(
            RepositoryFileTooLargeException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(ApiError.of(HttpStatus.PAYLOAD_TOO_LARGE, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(RepositoryFileNotTextException.class)
    ResponseEntity<ApiError> handleRepositoryFileNotText(
            RepositoryFileNotTextException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
                .body(ApiError.of(HttpStatus.UNSUPPORTED_MEDIA_TYPE, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(RepositoryUnavailableException.class)
    ResponseEntity<ApiError> handleRepositoryUnavailable(
            RepositoryUnavailableException ex,
            HttpServletRequest request
    ) {
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(ApiError.of(HttpStatus.BAD_GATEWAY, ex.getMessage(), request.getRequestURI(), null));
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> handleUnexpected(Exception ex, HttpServletRequest request) {
        log.error("Unhandled exception for {}", request.getRequestURI(), ex);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiError.of(HttpStatus.INTERNAL_SERVER_ERROR,
                        "An unexpected error occurred", request.getRequestURI(), null));
    }
}
