package com.stockify.service;

import com.stockify.dto.SaleDtos.*;
import com.stockify.entity.*;
import com.stockify.enums.MovementType;
import com.stockify.enums.NotificationType;
import com.stockify.exception.BusinessValidationException;
import com.stockify.exception.ResourceNotFoundException;
import com.stockify.repository.ProductRepository;
import com.stockify.repository.SaleRepository;
import com.stockify.repository.StockMovementRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class SaleService {

    private final SaleRepository saleRepository;
    private final ProductRepository productRepository;
    private final StockMovementRepository stockMovementRepository;
    private final NotificationService notificationService;

    public SaleService(SaleRepository saleRepository,
                       ProductRepository productRepository,
                       StockMovementRepository stockMovementRepository,
                       NotificationService notificationService) {
        this.saleRepository = saleRepository;
        this.productRepository = productRepository;
        this.stockMovementRepository = stockMovementRepository;
        this.notificationService = notificationService;
    }

    @Transactional
    public SaleResponse createSale(SaleRequest request, User soldBy) {
        if (request.items() == null || request.items().isEmpty()) {
            throw new BusinessValidationException("Cannot complete a sale with an empty cart.");
        }

        String invoiceNumber = generateInvoiceNumber();
        Sale sale = new Sale();
        sale.setInvoiceNumber(invoiceNumber);
        sale.setPaymentMethod(request.paymentMethod());
        sale.setSoldBy(soldBy);
        sale.setCustomerName(request.customerName() != null && !request.customerName().isBlank()
                ? request.customerName().trim() : "Walk-in Customer");
        sale.setNotes(request.notes() != null ? request.notes().trim() : null);
        sale.setSaleDate(LocalDateTime.now());

        BigDecimal subtotal = BigDecimal.ZERO;
        List<Product> updatedProducts = new ArrayList<>();
        List<StockMovement> movements = new ArrayList<>();

        for (SaleItemRequest itemReq : request.items()) {
            Product product = productRepository.findByIdWithDetails(itemReq.productId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + itemReq.productId()));

            int available = product.getAvailableQuantity();
            if (available < itemReq.quantity()) {
                throw new BusinessValidationException(
                        "Insufficient stock for '" + product.getName() + "'. Available: " + available
                                + ", Requested: " + itemReq.quantity());
            }

            int newQty = available - itemReq.quantity();
            product.setAvailableQuantity(newQty);
            updatedProducts.add(product);

            BigDecimal lineTotal = product.getSellingPrice().multiply(BigDecimal.valueOf(itemReq.quantity()));
            subtotal = subtotal.add(lineTotal);

            SaleItem saleItem = new SaleItem();
            saleItem.setProduct(product);
            saleItem.setProductNameSnapshot(product.getName());
            saleItem.setSkuSnapshot(product.getSku());
            saleItem.setCategoryNameSnapshot(product.getCategory() != null ? product.getCategory().getName() : "Uncategorized");
            saleItem.setQuantity(itemReq.quantity());
            saleItem.setUnitPrice(product.getSellingPrice());
            saleItem.setLineTotal(lineTotal);
            sale.addItem(saleItem);

            StockMovement movement = new StockMovement();
            movement.setProduct(product);
            movement.setMovementType(MovementType.OUT);
            movement.setQuantity(itemReq.quantity());
            movement.setPreviousQuantity(available);
            movement.setNewQuantity(newQty);
            movement.setReason("POS Sale (" + invoiceNumber + ")");
            movement.setReferenceDate(LocalDate.now());
            movement.setPerformedBy(soldBy);
            movements.add(movement);
        }

        BigDecimal discount = request.discount() != null ? request.discount() : BigDecimal.ZERO;
        if (discount.compareTo(subtotal) > 0) {
            throw new BusinessValidationException("Discount cannot exceed the subtotal amount.");
        }

        sale.setSubtotal(subtotal);
        sale.setDiscount(discount);
        sale.setTotalAmount(subtotal.subtract(discount));

        productRepository.saveAll(updatedProducts);
        Sale savedSale = saleRepository.save(sale);
        stockMovementRepository.saveAll(movements);

        notificationService.createNotification(
                NotificationType.SALE,
                "New Sale: " + savedSale.getInvoiceNumber(),
                "Completed sale " + savedSale.getInvoiceNumber() + " for " + savedSale.getTotalAmount()
                        + " via " + savedSale.getPaymentMethod().name() + ".",
                "SALE",
                savedSale.getId()
        );

        for (Product p : updatedProducts) {
            notificationService.checkAndNotifyStockLevel(p);
        }

        return toResponse(savedSale);
    }

    public List<SaleResponse> getAllSales() {
        return saleRepository.findAllOrderBySaleDateDesc()
                .stream()
                .map(SaleService::toSummaryResponse)
                .toList();
    }

    public SaleResponse getSaleById(Long id) {
        Sale sale = saleRepository.findByIdWithItems(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sale invoice not found."));
        return toResponse(sale);
    }

    private String generateInvoiceNumber() {
        String datePart = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
        String randomPart = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        return "INV-" + datePart + "-" + randomPart;
    }

    public static SaleResponse toResponse(Sale s) {
        List<SaleItemResponse> items = s.getItems().stream()
                .map(i -> new SaleItemResponse(
                        i.getId(),
                        i.getProduct().getId(),
                        i.getProductNameSnapshot(),
                        i.getSkuSnapshot(),
                        i.getCategoryNameSnapshot(),
                        i.getQuantity(),
                        i.getUnitPrice(),
                        i.getLineTotal()
                ))
                .toList();

        return new SaleResponse(
                s.getId(),
                s.getInvoiceNumber(),
                s.getSubtotal(),
                s.getDiscount(),
                s.getTotalAmount(),
                s.getPaymentMethod().name(),
                s.getSoldBy() != null ? s.getSoldBy().getFullName() : "System",
                s.getCustomerName(),
                s.getNotes(),
                s.getSaleDate(),
                items
        );
    }

    public static SaleResponse toSummaryResponse(Sale s) {
        return new SaleResponse(
                s.getId(),
                s.getInvoiceNumber(),
                s.getSubtotal(),
                s.getDiscount(),
                s.getTotalAmount(),
                s.getPaymentMethod().name(),
                s.getSoldBy() != null ? s.getSoldBy().getFullName() : "System",
                s.getCustomerName(),
                s.getNotes(),
                s.getSaleDate(),
                List.of()
        );
    }
}
