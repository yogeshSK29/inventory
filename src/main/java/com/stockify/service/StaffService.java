package com.stockify.service;

import com.stockify.dto.SaleDtos.SaleResponse;
import com.stockify.dto.StaffDtos.*;
import com.stockify.dto.StockDtos.StockMovementResponse;
import com.stockify.entity.User;
import com.stockify.enums.Role;
import com.stockify.exception.BusinessValidationException;
import com.stockify.exception.DuplicateResourceException;
import com.stockify.exception.ResourceNotFoundException;
import com.stockify.repository.SaleRepository;
import com.stockify.repository.StockMovementRepository;
import com.stockify.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class StaffService {

    private final UserRepository userRepository;
    private final SaleRepository saleRepository;
    private final StockMovementRepository stockMovementRepository;
    private final PasswordEncoder passwordEncoder;

    public StaffService(UserRepository userRepository,
                        SaleRepository saleRepository,
                        StockMovementRepository stockMovementRepository,
                        PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.saleRepository = saleRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public List<StaffResponse> getAllStaff() {
        return userRepository.findByRoleOrderByCreatedAtDesc(Role.STAFF)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public StaffResponse createStaff(StaffCreateRequest req) {
        String username = req.username().trim();
        String email = req.email().trim();

        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw new DuplicateResourceException("Username '" + username + "' is already taken.");
        }
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new DuplicateResourceException("Email '" + email + "' is already registered.");
        }

        User staff = new User();
        staff.setUsername(username);
        staff.setFullName(req.fullName().trim());
        staff.setEmail(email);
        staff.setPasswordHash(passwordEncoder.encode(req.password()));
        staff.setPhone(req.phone() != null ? req.phone().trim() : null);
        staff.setRole(Role.STAFF);
        staff.setActive(req.active());

        return toResponse(userRepository.save(staff));
    }

    @Transactional
    public StaffResponse updateStaff(Long id, StaffUpdateRequest req) {
        User staff = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found."));
        if (staff.getRole() != Role.STAFF) {
            throw new BusinessValidationException("Only staff accounts can be edited from Staff Management.");
        }

        String email = req.email().trim();
        userRepository.findByEmailIgnoreCase(email).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new DuplicateResourceException("Email '" + email + "' is already in use.");
            }
        });

        staff.setFullName(req.fullName().trim());
        staff.setEmail(email);
        staff.setPhone(req.phone() != null ? req.phone().trim() : null);
        staff.setActive(req.active());

        if (req.newPassword() != null && !req.newPassword().isBlank()) {
            if (req.newPassword().length() < 6) {
                throw new BusinessValidationException("New password must be at least 6 characters.");
            }
            staff.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        }

        return toResponse(userRepository.save(staff));
    }

    @Transactional
    public StaffResponse toggleStatus(Long id) {
        User staff = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found."));
        if (staff.getRole() != Role.STAFF) {
            throw new BusinessValidationException("Cannot deactivate an admin account here.");
        }
        staff.setActive(!staff.isActive());
        return toResponse(userRepository.save(staff));
    }

    @Transactional(readOnly = true)
    public StaffActivityResponse getStaffActivity(Long id) {
        User staff = userRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found."));
        List<SaleResponse> sales = saleRepository.findBySoldByIdOrderBySaleDateDesc(id)
                .stream()
                .limit(20)
                .map(SaleService::toSummaryResponse)
                .toList();
        List<StockMovementResponse> movements = stockMovementRepository.findByPerformedByIdOrderByCreatedAtDesc(id)
                .stream()
                .limit(20)
                .map(StockService::toResponse)
                .toList();
        return new StaffActivityResponse(toResponse(staff), sales, movements);
    }

    private StaffResponse toResponse(User u) {
        return new StaffResponse(
                u.getId(),
                u.getUsername(),
                u.getFullName(),
                u.getEmail(),
                u.getPhone(),
                u.getRole().name(),
                u.isActive(),
                u.getLastLoginAt(),
                u.getCreatedAt()
        );
    }
}
