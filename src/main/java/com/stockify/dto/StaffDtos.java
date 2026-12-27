package com.stockify.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

public class StaffDtos {

    public record StaffCreateRequest(
            @NotBlank(message = "Username is required") @Size(min = 3, max = 60) String username,
            @NotBlank(message = "Full name is required") @Size(max = 100) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Invalid email format") String email,
            @NotBlank(message = "Password is required") @Size(min = 6, message = "Password must be at least 6 characters") String password,
            @Size(max = 30) String phone,
            boolean active
    ) {}

    public record StaffUpdateRequest(
            @NotBlank(message = "Full name is required") @Size(max = 100) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Invalid email format") String email,
            @Size(max = 30) String phone,
            String newPassword,
            boolean active
    ) {}

    public record StaffResponse(
            Long id,
            String username,
            String fullName,
            String email,
            String phone,
            String role,
            boolean active,
            LocalDateTime lastLoginAt,
            LocalDateTime createdAt
    ) {}

    public record StaffActivityResponse(
            StaffResponse staff,
            List<SaleDtos.SaleResponse> recentSales,
            List<StockDtos.StockMovementResponse> recentStockMovements
    ) {}
}
