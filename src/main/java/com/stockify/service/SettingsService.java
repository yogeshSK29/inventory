package com.stockify.service;

import com.stockify.dto.AuthDtos.*;
import com.stockify.dto.SettingsDtos.*;
import com.stockify.entity.AppSettings;
import com.stockify.entity.User;
import com.stockify.exception.BusinessValidationException;
import com.stockify.exception.DuplicateResourceException;
import com.stockify.repository.AppSettingsRepository;
import com.stockify.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SettingsService {

    private final AppSettingsRepository settingsRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public SettingsService(AppSettingsRepository settingsRepository,
                           UserRepository userRepository,
                           PasswordEncoder passwordEncoder) {
        this.settingsRepository = settingsRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public SettingsResponse getSettings() {
        AppSettings s = settingsRepository.findAll().stream().findFirst()
                .orElseGet(() -> settingsRepository.save(new AppSettings()));
        return toSettingsResponse(s);
    }

    @Transactional
    public SettingsResponse updateSettings(SettingsRequest req) {
        AppSettings s = settingsRepository.findAll().stream().findFirst()
                .orElseGet(AppSettings::new);
        s.setBusinessName(req.businessName().trim());
        s.setContactEmail(req.contactEmail() != null ? req.contactEmail().trim() : null);
        s.setContactPhone(req.contactPhone() != null ? req.contactPhone().trim() : null);
        s.setAddress(req.address() != null ? req.address().trim() : null);
        s.setCurrencySymbol(req.currencySymbol().trim());
        return toSettingsResponse(settingsRepository.save(s));
    }

    @Transactional
    public UserInfoResponse updateProfile(User user, ProfileUpdateRequest req) {
        String email = req.email().trim();
        userRepository.findByEmailIgnoreCase(email).ifPresent(existing -> {
            if (!existing.getId().equals(user.getId())) {
                throw new DuplicateResourceException("Email '" + email + "' is already in use.");
            }
        });
        user.setFullName(req.fullName().trim());
        user.setEmail(email);
        user.setPhone(req.phone() != null ? req.phone().trim() : null);
        User saved = userRepository.save(user);
        return new UserInfoResponse(
                saved.getId(), saved.getUsername(), saved.getFullName(),
                saved.getEmail(), saved.getPhone(), saved.getRole().name(), saved.isActive()
        );
    }

    @Transactional
    public void changePassword(User user, PasswordChangeRequest req) {
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw new BusinessValidationException("Current password is incorrect.");
        }
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        userRepository.save(user);
    }

    private SettingsResponse toSettingsResponse(AppSettings s) {
        return new SettingsResponse(
                s.getId(),
                s.getBusinessName(),
                s.getContactEmail(),
                s.getContactPhone(),
                s.getAddress(),
                s.getCurrencySymbol()
        );
    }
}
