package com.stockify.controller;

import com.stockify.config.CustomUserDetails;
import com.stockify.dto.SaleDtos.SaleRequest;
import com.stockify.dto.SaleDtos.SaleResponse;
import com.stockify.entity.User;
import com.stockify.repository.UserRepository;
import com.stockify.service.SaleService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sales")
public class SaleController {

    private final SaleService saleService;
    private final UserRepository userRepository;

    public SaleController(SaleService saleService, UserRepository userRepository) {
        this.saleService = saleService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<List<SaleResponse>> getAll() {
        return ResponseEntity.ok(saleService.getAllSales());
    }

    @GetMapping("/{id}")
    public ResponseEntity<SaleResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(saleService.getSaleById(id));
    }

    @PostMapping
    public ResponseEntity<SaleResponse> create(@Valid @RequestBody SaleRequest request,
                                               Authentication authentication) {
        CustomUserDetails details = (CustomUserDetails) authentication.getPrincipal();
        User currentUser = userRepository.findById(details.getId()).orElse(null);
        return ResponseEntity.status(HttpStatus.CREATED).body(saleService.createSale(request, currentUser));
    }
}
