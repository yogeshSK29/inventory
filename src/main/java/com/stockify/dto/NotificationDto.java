package com.stockify.dto;

import java.time.LocalDateTime;

public record NotificationDto(
        Long id,
        String type,
        String title,
        String message,
        boolean read,
        String relatedEntityType,
        Long relatedEntityId,
        LocalDateTime createdAt
) {}
