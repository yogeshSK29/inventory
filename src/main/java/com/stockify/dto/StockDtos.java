package com.stockify.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

public class StockDtos {

    public record StockInRequest(
            @NotNull(message = "Product is required") Long productId,
            @NotNull(message = "Quantity is required") @Min(value = 1, message = "Quantity must be at least 1") Integer quantity,
            Long supplierId,
            LocalDate purchaseDate,
            @Size(max = 500) String notes
    ) {}

    public record StockOutRequest(
            @NotNull(message = "Product is required") Long productId,
            @NotNull(message = "Quantity is required") @Min(value = 1, message = "Quantity must be at least 1") Integer quantity,
            @NotBlank(message = "Reason is required") @Size(max = 120) String reason,
            @Size(max = 500) String notes
    ) {}

    public record StockMovementResponse(
            Long id,
            Long productId,
            String productName,
            String sku,
            String movementType,
            Integer quantity,
            Integer previousQuantity,
            Integer newQuantity,
            Long supplierId,
            String supplierName,
            String reason,
            LocalDate referenceDate,
            String notes,
            String performedByName,
            LocalDateTime createdAt
    ) {}
}
