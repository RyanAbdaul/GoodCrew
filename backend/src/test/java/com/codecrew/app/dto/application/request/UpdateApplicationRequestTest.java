package com.codecrew.app.dto.application.request;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UpdateApplicationRequestTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void acceptsApplicationIdAndCv() {
        // Arrange
        MockMultipartFile cv = new MockMultipartFile("cv", "cv.pdf", "application/pdf", new byte[]{1});
        UpdateApplicationRequest request = new UpdateApplicationRequest(UUID.randomUUID(), cv);

        // Act
        var violations = validator.validate(request);

        // Assert
        assertTrue(violations.isEmpty());
    }

    @Test
    void rejectsNullApplicationId() {
        // Arrange
        MockMultipartFile cv = new MockMultipartFile("cv", "cv.pdf", "application/pdf", new byte[]{1});
        UpdateApplicationRequest request = new UpdateApplicationRequest(null, cv);

        // Act
        var violations = validator.validate(request);

        // Assert
        assertEquals(1, violations.size());
        assertEquals("applicationId must not be null", violations.iterator().next().getMessage());
    }

    @Test
    void rejectsNullCv() {
        // Arrange
        UpdateApplicationRequest request = new UpdateApplicationRequest(UUID.randomUUID(), null);

        // Act
        var violations = validator.validate(request);

        // Assert
        assertEquals(1, violations.size());
        assertEquals("cv must not be null", violations.iterator().next().getMessage());
    }
}
