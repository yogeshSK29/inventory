package com.stockify.controller;

import com.stockify.config.CustomUserDetails;
import com.stockify.dto.StockDtos.StockInRequest;
import com.stockify.dto.StockDtos.StockMovementResponse;
import com.stockify.dto.StockDtos.StockOutRequest;
import com.stockify.entity.User;
import com.stockify.enums.MovementType;
import com.stockify.repository.UserRepository;
import com.stockify.service.StockService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/stock")
public class StockController {

    private final StockService stockService;
    private final UserRepository userRepository;

    public StockController(StockService stockService, UserRepository userRepository) {
        this.stockService = stockService;
        this.userRepository = userRepository;
    }

    @PostMapping("/in")
    public ResponseEntity<StockMovementResponse> stockIn(@Valid @RequestBody StockInRequest request,
                                                         Authentication authentication) {
        User currentUser = getUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED).body(stockService.stockIn(request, currentUser));
    }

    @PostMapping("/out")
    public ResponseEntity<StockMovementResponse> stockOut(@Valid @RequestBody StockOutRequest request,
                                                          Authentication authentication) {
        User currentUser = getUser(authentication);
        return ResponseEntity.status(HttpStatus.CREATED).body(stockService.stockOut(request, currentUser));
    }

    @GetMapping("/movements")
    public ResponseEntity<List<StockMovementResponse>> movements(
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) Long productId) {
        return ResponseEntity.ok(stockService.getMovements(type, productId));
    }

    private User getUser(Authentication authentication) {
        CustomUserDetails details = (CustomUserDetails) authentication.getPrincipal();
        return userRepository.findById(details.getId()).orElse(null);
    }
}
