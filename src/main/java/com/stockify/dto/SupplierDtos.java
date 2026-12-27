package com.stockify.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public class SupplierDtos {

    public record SupplierRequest(
            @NotBlank(message = "Supplier name is required") @Size(max = 100) String supplierName,
            @NotBlank(message = "Contact number is required") @Size(max = 30) String contactNumber,
            @Email(message = "Invalid email format") @Size(max = 120) String email,
            @Size(max = 255) String address,
            @Size(max = 120) String companyName,
            @Size(max = 500) String notes
    ) {}

    public record SupplierResponse(
            Long id,
            String supplierCode,
            String supplierName,
            String contactNumber,
            String email,
            String address,
            String companyName,
            String notes,
            long productCount,
            LocalDateTime createdAt
    ) {}
}
