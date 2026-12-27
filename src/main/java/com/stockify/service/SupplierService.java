package com.stockify.service;

import com.stockify.dto.ProductDtos.ProductResponse;
import com.stockify.dto.SupplierDtos.SupplierRequest;
import com.stockify.dto.SupplierDtos.SupplierResponse;
import com.stockify.entity.Product;
import com.stockify.entity.Supplier;
import com.stockify.exception.ResourceNotFoundException;
import com.stockify.repository.ProductRepository;
import com.stockify.repository.SupplierRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class SupplierService {

    private final SupplierRepository supplierRepository;
    private final ProductRepository productRepository;

    public SupplierService(SupplierRepository supplierRepository, ProductRepository productRepository) {
        this.supplierRepository = supplierRepository;
        this.productRepository = productRepository;
    }

    public List<SupplierResponse> getAll(String search) {
        List<Supplier> suppliers = (search != null && !search.isBlank())
                ? supplierRepository.searchSuppliers(search.trim())
                : supplierRepository.findAllByOrderBySupplierNameAsc();
        java.util.Map<Long, Long> counts = new java.util.HashMap<>();
        for (Object[] row : productRepository.countProductsGroupedBySupplier()) {
            counts.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }
        return suppliers.stream()
                .map(s -> new SupplierResponse(
                        s.getId(), s.getSupplierCode(), s.getSupplierName(), s.getContactNumber(),
                        s.getEmail(), s.getAddress(), s.getCompanyName(), s.getNotes(),
                        counts.getOrDefault(s.getId(), 0L), s.getCreatedAt()))
                .toList();
    }

    public SupplierResponse getById(Long id) {
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supplier not found with id: " + id));
        return toResponse(supplier);
    }

    @Transactional
    public SupplierResponse create(SupplierRequest request) {
        Supplier supplier = new Supplier();
        applyRequest(supplier, request);
        Supplier saved = supplierRepository.save(supplier);
        saved.setSupplierCode(String.format("SUP-%04d", saved.getId()));
        return toResponse(supplierRepository.save(saved));
    }

    @Transactional
    public SupplierResponse update(Long id, SupplierRequest request) {
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supplier not found with id: " + id));
        applyRequest(supplier, request);
        return toResponse(supplierRepository.save(supplier));
    }

    @Transactional
    public void delete(Long id) {
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Supplier not found with id: " + id));
        List<Product> products = productRepository.findBySupplierIdOrderByNameAsc(id);
        for (Product p : products) {
            p.setSupplier(null);
        }
        productRepository.saveAll(products);
        supplierRepository.delete(supplier);
    }

    public List<ProductResponse> getProductsBySupplier(Long supplierId) {
        if (!supplierRepository.existsById(supplierId)) {
            throw new ResourceNotFoundException("Supplier not found with id: " + supplierId);
        }
        return productRepository.findBySupplierIdOrderByNameAsc(supplierId)
                .stream()
                .map(ProductService::toResponse)
                .toList();
    }

    private void applyRequest(Supplier s, SupplierRequest req) {
        s.setSupplierName(req.supplierName().trim());
        s.setContactNumber(req.contactNumber().trim());
        s.setEmail(req.email() != null && !req.email().isBlank() ? req.email().trim() : null);
        s.setAddress(req.address() != null ? req.address().trim() : null);
        s.setCompanyName(req.companyName() != null ? req.companyName().trim() : null);
        s.setNotes(req.notes() != null ? req.notes().trim() : null);
    }

    private SupplierResponse toResponse(Supplier s) {
        return new SupplierResponse(
                s.getId(),
                s.getSupplierCode(),
                s.getSupplierName(),
                s.getContactNumber(),
                s.getEmail(),
                s.getAddress(),
                s.getCompanyName(),
                s.getNotes(),
                productRepository.countBySupplierId(s.getId()),
                s.getCreatedAt()
        );
    }
}
