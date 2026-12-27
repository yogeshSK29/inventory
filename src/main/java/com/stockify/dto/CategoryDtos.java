package com.stockify.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public class CategoryDtos {

    public record CategoryRequest(
            @NotBlank(message = "Category name is required") @Size(max = 80) String name,
            @Size(max = 255) String description
    ) {}

    public record CategoryResponse(
            Long id,
            String name,
            String description,
            long productCount,
            LocalDateTime createdAt
    ) {}
}
