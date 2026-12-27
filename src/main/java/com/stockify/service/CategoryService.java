package com.stockify.service;

import com.stockify.dto.CategoryDtos.CategoryRequest;
import com.stockify.dto.CategoryDtos.CategoryResponse;
import com.stockify.dto.ProductDtos.ProductResponse;
import com.stockify.entity.Category;
import com.stockify.entity.Product;
import com.stockify.exception.BusinessValidationException;
import com.stockify.exception.DuplicateResourceException;
import com.stockify.exception.ResourceNotFoundException;
import com.stockify.repository.CategoryRepository;
import com.stockify.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;

    public CategoryService(CategoryRepository categoryRepository, ProductRepository productRepository) {
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
    }

    public List<CategoryResponse> getAll(String search) {
        List<Category> categories = (search != null && !search.isBlank())
                ? categoryRepository.findByNameContainingIgnoreCaseOrderByNameAsc(search.trim())
                : categoryRepository.findAllByOrderByNameAsc();
        java.util.Map<Long, Long> counts = new java.util.HashMap<>();
        for (Object[] row : productRepository.countProductsGroupedByCategory()) {
            counts.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
        }
        return categories.stream()
                .map(c -> new CategoryResponse(
                        c.getId(), c.getName(), c.getDescription(),
                        counts.getOrDefault(c.getId(), 0L), c.getCreatedAt()))
                .toList();
    }

    public CategoryResponse getById(Long id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + id));
        return toResponse(category);
    }

    @Transactional
    public CategoryResponse create(CategoryRequest request) {
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw new DuplicateResourceException("Category '" + name + "' already exists.");
        }
        Category category = new Category();
        category.setName(name);
        category.setDescription(request.description() != null ? request.description().trim() : null);
        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public CategoryResponse update(Long id, CategoryRequest request) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + id));
        String name = request.name().trim();
        categoryRepository.findByNameIgnoreCase(name).ifPresent(existing -> {
            if (!existing.getId().equals(id)) {
                throw new DuplicateResourceException("Category '" + name + "' already exists.");
            }
        });
        category.setName(name);
        category.setDescription(request.description() != null ? request.description().trim() : null);
        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public void delete(Long id, Long reassignToCategoryId) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with id: " + id));
        long count = productRepository.countByCategoryId(id);
        if (count > 0) {
            if (reassignToCategoryId == null) {
                throw new BusinessValidationException(
                        "Cannot delete category '" + category.getName() + "' because it has " + count
                                + " product(s). Please reassign them to another category first.");
            }
            if (reassignToCategoryId.equals(id)) {
                throw new BusinessValidationException("Cannot reassign products to the same category being deleted.");
            }
            Category target = categoryRepository.findById(reassignToCategoryId)
                    .orElseThrow(() -> new ResourceNotFoundException("Target category not found."));
            List<Product> products = productRepository.findByCategoryIdOrderByNameAsc(id);
            for (Product p : products) {
                p.setCategory(target);
            }
            productRepository.saveAll(products);
        }
        categoryRepository.delete(category);
    }

    public List<ProductResponse> getProductsByCategory(Long categoryId) {
        if (!categoryRepository.existsById(categoryId)) {
            throw new ResourceNotFoundException("Category not found with id: " + categoryId);
        }
        return productRepository.findByCategoryIdOrderByNameAsc(categoryId)
                .stream()
                .map(ProductService::toResponse)
                .toList();
    }

    private CategoryResponse toResponse(Category c) {
        return new CategoryResponse(
                c.getId(),
                c.getName(),
                c.getDescription(),
                productRepository.countByCategoryId(c.getId()),
                c.getCreatedAt()
        );
    }
}
