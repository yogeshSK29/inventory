package com.stockify.service;

import com.stockify.dto.StockDtos.StockInRequest;
import com.stockify.dto.StockDtos.StockMovementResponse;
import com.stockify.dto.StockDtos.StockOutRequest;
import com.stockify.entity.Product;
import com.stockify.entity.StockMovement;
import com.stockify.entity.Supplier;
import com.stockify.entity.User;
import com.stockify.enums.MovementType;
import com.stockify.enums.NotificationType;
import com.stockify.exception.BusinessValidationException;
import com.stockify.exception.ResourceNotFoundException;
import com.stockify.repository.ProductRepository;
import com.stockify.repository.StockMovementRepository;
import com.stockify.repository.SupplierRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class StockService {

    private final ProductRepository productRepository;
    private final SupplierRepository supplierRepository;
    private final StockMovementRepository stockMovementRepository;
    private final NotificationService notificationService;

    public StockService(ProductRepository productRepository,
                        SupplierRepository supplierRepository,
                        StockMovementRepository stockMovementRepository,
                        NotificationService notificationService) {
        this.productRepository = productRepository;
        this.supplierRepository = supplierRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.notificationService = notificationService;
    }

    @Transactional
    public StockMovementResponse stockIn(StockInRequest request, User currentUser) {
        Product product = productRepository.findByIdWithDetails(request.productId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found."));

        Supplier supplier = null;
        if (request.supplierId() != null) {
            supplier = supplierRepository.findById(request.supplierId())
                    .orElseThrow(() -> new ResourceNotFoundException("Supplier not found."));
        } else if (product.getSupplier() != null) {
            supplier = product.getSupplier();
        }

        int prevQty = product.getAvailableQuantity();
        int newQty = prevQty + request.quantity();
        product.setAvailableQuantity(newQty);
        productRepository.save(product);

        StockMovement movement = new StockMovement();
        movement.setProduct(product);
        movement.setMovementType(MovementType.IN);
        movement.setQuantity(request.quantity());
        movement.setPreviousQuantity(prevQty);
        movement.setNewQuantity(newQty);
        movement.setSupplier(supplier);
        movement.setReason("Stock Arrival");
        movement.setReferenceDate(request.purchaseDate() != null ? request.purchaseDate() : LocalDate.now());
        movement.setNotes(request.notes() != null ? request.notes().trim() : null);
        movement.setPerformedBy(currentUser);

        StockMovement saved = stockMovementRepository.save(movement);

        notificationService.createNotification(
                NotificationType.STOCK_IN,
                "Stock Arrival: " + product.getName(),
                "Added " + request.quantity() + " units of " + product.getName() + " (New stock: " + newQty + ").",
                "PRODUCT",
                product.getId()
        );

        return toResponse(saved);
    }

    @Transactional
    public StockMovementResponse stockOut(StockOutRequest request, User currentUser) {
        Product product = productRepository.findByIdWithDetails(request.productId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found."));

        int prevQty = product.getAvailableQuantity();
        if (prevQty < request.quantity()) {
            throw new BusinessValidationException(
                    "Insufficient stock for '" + product.getName() + "'. Available: " + prevQty + ", Requested: " + request.quantity());
        }

        int newQty = prevQty - request.quantity();
        product.setAvailableQuantity(newQty);
        productRepository.save(product);

        StockMovement movement = new StockMovement();
        movement.setProduct(product);
        movement.setMovementType(MovementType.OUT);
        movement.setQuantity(request.quantity());
        movement.setPreviousQuantity(prevQty);
        movement.setNewQuantity(newQty);
        movement.setReason(request.reason().trim());
        movement.setReferenceDate(LocalDate.now());
        movement.setNotes(request.notes() != null ? request.notes().trim() : null);
        movement.setPerformedBy(currentUser);

        StockMovement saved = stockMovementRepository.save(movement);
        notificationService.checkAndNotifyStockLevel(product);

        return toResponse(saved);
    }

    public List<StockMovementResponse> getMovements(MovementType type, Long productId) {
        return stockMovementRepository.findFiltered(type, productId)
                .stream()
                .map(StockService::toResponse)
                .toList();
    }

    public static StockMovementResponse toResponse(StockMovement sm) {
        return new StockMovementResponse(
                sm.getId(),
                sm.getProduct().getId(),
                sm.getProduct().getName(),
                sm.getProduct().getSku(),
                sm.getMovementType().name(),
                sm.getQuantity(),
                sm.getPreviousQuantity(),
                sm.getNewQuantity(),
                sm.getSupplier() != null ? sm.getSupplier().getId() : null,
                sm.getSupplier() != null ? sm.getSupplier().getSupplierName() : null,
                sm.getReason(),
                sm.getReferenceDate(),
                sm.getNotes(),
                sm.getPerformedBy() != null ? sm.getPerformedBy().getFullName() : "System",
                sm.getCreatedAt()
        );
    }
}
