package com.stockify.dto;

import com.stockify.enums.PaymentMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class SaleDtos {

    public record SaleItemRequest(
            @NotNull(message = "Product ID is required") Long productId,
            @NotNull(message = "Quantity is required") @Min(value = 1, message = "Quantity must be at least 1") Integer quantity
    ) {}

    public record SaleRequest(
            @NotEmpty(message = "Cart cannot be empty") @Valid List<SaleItemRequest> items,
            @DecimalMin(value = "0.00", message = "Discount cannot be negative") BigDecimal discount,
            @NotNull(message = "Payment method is required") PaymentMethod paymentMethod,
            @Size(max = 120) String customerName,
            @Size(max = 500) String notes
    ) {}

    public record SaleItemResponse(
            Long id,
            Long productId,
            String productName,
            String sku,
            String categoryName,
            Integer quantity,
            BigDecimal unitPrice,
            BigDecimal lineTotal
    ) {}

    public record SaleResponse(
            Long id,
            String invoiceNumber,
            BigDecimal subtotal,
            BigDecimal discount,
            BigDecimal totalAmount,
            String paymentMethod,
            String soldByName,
            String customerName,
            String notes,
            LocalDateTime saleDate,
            List<SaleItemResponse> items
    ) {}
}
