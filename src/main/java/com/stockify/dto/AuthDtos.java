package com.stockify.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {

    public record LoginRequest(
            @NotBlank(message = "Username is required") String username,
            @NotBlank(message = "Password is required") String password
    ) {}

    public record UserInfoResponse(
            Long id,
            String username,
            String fullName,
            String email,
            String phone,
            String role,
            boolean active
    ) {}

    public record ProfileUpdateRequest(
            @NotBlank(message = "Full name is required") @Size(max = 100) String fullName,
            @NotBlank(message = "Email is required") @Email(message = "Invalid email format") String email,
            @Size(max = 30) String phone
    ) {}

    public record PasswordChangeRequest(
            @NotBlank(message = "Current password is required") String currentPassword,
            @NotBlank(message = "New password is required") @Size(min = 6, message = "New password must be at least 6 characters") String newPassword
    ) {}
}
