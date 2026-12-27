package com.stockify.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class ProductDtos {

    public record ProductRequest(
            @NotBlank(message = "Product name is required") @Size(max = 150) String name,
            @Size(max = 500) String imageUrl,
            @NotBlank(message = "SKU / Barcode is required") @Size(max = 60) String sku,
            @NotNull(message = "Category is required") Long categoryId,
            @NotNull(message = "Purchase price is required") @DecimalMin(value = "0.00", message = "Purchase price cannot be negative") BigDecimal purchasePrice,
            @NotNull(message = "Selling price is required") @DecimalMin(value = "0.00", message = "Selling price cannot be negative") BigDecimal sellingPrice,
            @NotNull(message = "Available quantity is required") @Min(value = 0, message = "Quantity cannot be negative") Integer availableQuantity,
            @NotNull(message = "Minimum stock level is required") @Min(value = 0, message = "Minimum stock level cannot be negative") Integer minStockLevel,
            Long supplierId,
            @Size(max = 1000) String description
    ) {}

    public record ProductResponse(
            Long id,
            String productCode,
            String name,
            String imageUrl,
            String sku,
            Long categoryId,
            String categoryName,
            BigDecimal purchasePrice,
            BigDecimal sellingPrice,
            Integer availableQuantity,
            Integer minStockLevel,
            Long supplierId,
            String supplierName,
            String description,
            String stockStatus,
            LocalDateTime dateAdded,
            LocalDateTime updatedAt
    ) {}
}
