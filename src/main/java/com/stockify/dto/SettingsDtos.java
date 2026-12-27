package com.stockify.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class SettingsDtos {

    public record SettingsRequest(
            @NotBlank(message = "Business name is required") @Size(max = 150) String businessName,
            @Size(max = 120) String contactEmail,
            @Size(max = 30) String contactPhone,
            @Size(max = 255) String address,
            @NotBlank(message = "Currency symbol is required") @Size(max = 10) String currencySymbol
    ) {}

    public record SettingsResponse(
            Long id,
            String businessName,
            String contactEmail,
            String contactPhone,
            String address,
            String currencySymbol
    ) {}
}
