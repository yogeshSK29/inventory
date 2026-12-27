package com.stockify.service;

import com.stockify.dto.ProductDtos.ProductRequest;
import com.stockify.dto.ProductDtos.ProductResponse;
import com.stockify.entity.*;
import com.stockify.enums.MovementType;
import com.stockify.exception.BusinessValidationException;
import com.stockify.exception.DuplicateResourceException;
import com.stockify.exception.ResourceNotFoundException;
import com.stockify.repository.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final SupplierRepository supplierRepository;
    private final StockMovementRepository stockMovementRepository;
    private final NotificationService notificationService;

    public ProductService(ProductRepository productRepository,
                          CategoryRepository categoryRepository,
                          SupplierRepository supplierRepository,
                          StockMovementRepository stockMovementRepository,
                          NotificationService notificationService) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.supplierRepository = supplierRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.notificationService = notificationService;
    }

    public Page<ProductResponse> getFiltered(String search, Long categoryId, int page, int size, String sortBy, String sortDir) {
        String validSort = switch (sortBy != null ? sortBy : "dateAdded") {
            case "name", "sellingPrice", "purchasePrice", "availableQuantity", "sku", "dateAdded" -> sortBy;
            default -> "dateAdded";
        };
        Sort sort = "asc".equalsIgnoreCase(sortDir) ? Sort.by(validSort).ascending() : Sort.by(validSort).descending();
        Pageable pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), sort);
        String q = (search != null && !search.isBlank()) ? search.trim() : null;
        return productRepository.findFiltered(q, categoryId, pageable).map(ProductService::toResponse);
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> getAllForSelect() {
        return productRepository.findAll(Sort.by("name").ascending())
                .stream()
                .map(ProductService::toResponse)
                .toList();
    }

    public ProductResponse getById(Long id) {
        Product product = productRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        return toResponse(product);
    }

    @Transactional
    public ProductResponse create(ProductRequest request, User currentUser) {
        String sku = request.sku().trim();
        if (productRepository.existsBySkuIgnoreCase(sku)) {
            throw new DuplicateResourceException("A product with SKU '" + sku + "' already exists.");
        }
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found."));
        Supplier supplier = null;
        if (request.supplierId() != null) {
            supplier = supplierRepository.findById(request.supplierId())
                    .orElseThrow(() -> new ResourceNotFoundException("Supplier not found."));
        }

        Product product = new Product();
        applyRequest(product, request, category, supplier);
        Product saved = productRepository.save(product);
        saved.setProductCode(String.format("PRD-%04d", saved.getId()));
        saved = productRepository.save(saved);

        if (saved.getAvailableQuantity() > 0) {
            StockMovement movement = new StockMovement();
            movement.setProduct(saved);
            movement.setMovementType(MovementType.IN);
            movement.setQuantity(saved.getAvailableQuantity());
            movement.setPreviousQuantity(0);
            movement.setNewQuantity(saved.getAvailableQuantity());
            movement.setSupplier(supplier);
            movement.setReason("Initial Stock");
            movement.setReferenceDate(LocalDate.now());
            movement.setNotes("Initial stock recorded upon product creation");
            movement.setPerformedBy(currentUser);
            stockMovementRepository.save(movement);
        }

        notificationService.checkAndNotifyStockLevel(saved);
        return toResponse(saved);
    }

    @Transactional
    public ProductResponse update(Long id, ProductRequest request) {
        Product product = productRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        String sku = request.sku().trim();
        if (productRepository.existsBySkuIgnoreCaseAndIdNot(sku, id)) {
            throw new DuplicateResourceException("Another product with SKU '" + sku + "' already exists.");
        }
        Category category = categoryRepository.findById(request.categoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found."));
        Supplier supplier = null;
        if (request.supplierId() != null) {
            supplier = supplierRepository.findById(request.supplierId())
                    .orElseThrow(() -> new ResourceNotFoundException("Supplier not found."));
        }

        applyRequest(product, request, category, supplier);
        Product saved = productRepository.save(product);
        notificationService.checkAndNotifyStockLevel(saved);
        return toResponse(saved);
    }

    @Transactional
    public void delete(Long id) {
        Product product = productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
        try {
            List<StockMovement> movements = stockMovementRepository.findFiltered(null, id);
            stockMovementRepository.deleteAll(movements);
            productRepository.delete(product);
            productRepository.flush();
        } catch (Exception ex) {
            throw new BusinessValidationException("Cannot delete product '" + product.getName()
                    + "' because it is referenced in past sales invoices.");
        }
    }

    private void applyRequest(Product p, ProductRequest req, Category category, Supplier supplier) {
        p.setName(req.name().trim());
        p.setImageUrl(req.imageUrl() != null && !req.imageUrl().isBlank() ? req.imageUrl().trim() : null);
        p.setSku(req.sku().trim());
        p.setCategory(category);
        p.setPurchasePrice(req.purchasePrice());
        p.setSellingPrice(req.sellingPrice());
        p.setAvailableQuantity(req.availableQuantity());
        p.setMinStockLevel(req.minStockLevel());
        p.setSupplier(supplier);
        p.setDescription(req.description() != null ? req.description().trim() : null);
    }

    public static ProductResponse toResponse(Product p) {
        return new ProductResponse(
                p.getId(),
                p.getProductCode(),
                p.getName(),
                p.getImageUrl(),
                p.getSku(),
                p.getCategory() != null ? p.getCategory().getId() : null,
                p.getCategory() != null ? p.getCategory().getName() : null,
                p.getPurchasePrice(),
                p.getSellingPrice(),
                p.getAvailableQuantity(),
                p.getMinStockLevel(),
                p.getSupplier() != null ? p.getSupplier().getId() : null,
                p.getSupplier() != null ? p.getSupplier().getSupplierName() : null,
                p.getDescription(),
                p.getStockStatus(),
                p.getDateAdded(),
                p.getUpdatedAt()
        );
    }
}
