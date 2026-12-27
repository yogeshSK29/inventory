package com.stockify.controller;

import com.stockify.dto.StaffDtos.*;
import com.stockify.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/staff")
public class StaffController {

    private final StaffService staffService;

    public StaffController(StaffService staffService) {
        this.staffService = staffService;
    }

    @GetMapping
    public ResponseEntity<List<StaffResponse>> getAll() {
        return ResponseEntity.ok(staffService.getAllStaff());
    }

    @PostMapping
    public ResponseEntity<StaffResponse> create(@Valid @RequestBody StaffCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(staffService.createStaff(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<StaffResponse> update(@PathVariable Long id,
                                                @Valid @RequestBody StaffUpdateRequest request) {
        return ResponseEntity.ok(staffService.updateStaff(id, request));
    }

    @PatchMapping("/{id}/toggle-status")
    public ResponseEntity<StaffResponse> toggleStatus(@PathVariable Long id) {
        return ResponseEntity.ok(staffService.toggleStatus(id));
    }

    @GetMapping("/{id}/activity")
    public ResponseEntity<StaffActivityResponse> getActivity(@PathVariable Long id) {
        return ResponseEntity.ok(staffService.getStaffActivity(id));
    }
}
