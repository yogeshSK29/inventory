package com.stockify.repository;

import com.stockify.entity.Product;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    Optional<Product> findBySkuIgnoreCase(String sku);
    boolean existsBySkuIgnoreCase(String sku);
    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);

    long countByCategoryId(Long categoryId);
    long countBySupplierId(Long supplierId);

    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"category", "supplier"})
    List<Product> findByCategoryIdOrderByNameAsc(Long categoryId);
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"category", "supplier"})
    List<Product> findBySupplierIdOrderByNameAsc(Long supplierId);
    @org.springframework.data.jpa.repository.EntityGraph(attributePaths = {"category", "supplier"})
    List<Product> findTop5ByOrderByDateAddedDesc();

    @Query("SELECT p FROM Product p LEFT JOIN FETCH p.category LEFT JOIN FETCH p.supplier WHERE p.id = :id")
    Optional<Product> findByIdWithDetails(@Param("id") Long id);

    @Query(value = "SELECT p FROM Product p JOIN FETCH p.category c LEFT JOIN FETCH p.supplier s " +
           "WHERE (:categoryId IS NULL OR c.id = :categoryId) " +
           "AND (:search IS NULL OR :search = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "OR LOWER(p.sku) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "OR LOWER(COALESCE(p.productCode, '')) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "OR CAST(p.id AS string) = :search)",
           countQuery = "SELECT COUNT(p) FROM Product p WHERE (:categoryId IS NULL OR p.category.id = :categoryId) " +
           "AND (:search IS NULL OR :search = '' OR LOWER(p.name) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "OR LOWER(p.sku) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "OR LOWER(COALESCE(p.productCode, '')) LIKE LOWER(CONCAT('%', :search, '%')) " +
           "OR CAST(p.id AS string) = :search)")
    Page<Product> findFiltered(@Param("search") String search, @Param("categoryId") Long categoryId, Pageable pageable);

    @Query("SELECT COALESCE(SUM(p.availableQuantity), 0) FROM Product p")
    Long sumTotalStockQuantity();

    @Query("SELECT COALESCE(SUM(p.availableQuantity * p.purchasePrice), 0) FROM Product p")
    BigDecimal sumTotalInventoryCostValue();

    @Query("SELECT COALESCE(SUM(p.availableQuantity * p.sellingPrice), 0) FROM Product p")
    BigDecimal sumTotalInventoryRetailValue();

    @Query("SELECT COUNT(p) FROM Product p WHERE p.availableQuantity > 0 AND p.availableQuantity <= p.minStockLevel")
    Long countLowStockProducts();

    @Query("SELECT COUNT(p) FROM Product p WHERE p.availableQuantity <= 0")
    Long countOutOfStockProducts();

    @Query("SELECT p FROM Product p JOIN FETCH p.category LEFT JOIN FETCH p.supplier " +
           "WHERE p.availableQuantity > 0 AND p.availableQuantity <= p.minStockLevel ORDER BY p.availableQuantity ASC")
    List<Product> findLowStockProducts();

    @Query("SELECT p FROM Product p JOIN FETCH p.category LEFT JOIN FETCH p.supplier " +
           "WHERE p.availableQuantity <= 0 ORDER BY p.name ASC")
    List<Product> findOutOfStockProducts();

    @Query("SELECT p FROM Product p JOIN FETCH p.category LEFT JOIN FETCH p.supplier " +
           "WHERE p.availableQuantity <= p.minStockLevel ORDER BY p.availableQuantity ASC, p.name ASC")
    List<Product> findAllStockAlertProducts();

    @Query("SELECT COUNT(p), COALESCE(SUM(p.availableQuantity), 0), " +
           "COALESCE(SUM(p.availableQuantity * p.purchasePrice), 0), " +
           "COALESCE(SUM(CASE WHEN p.availableQuantity > 0 AND p.availableQuantity <= p.minStockLevel THEN 1 ELSE 0 END), 0), " +
           "COALESCE(SUM(CASE WHEN p.availableQuantity <= 0 THEN 1 ELSE 0 END), 0) " +
           "FROM Product p")
    List<Object[]> getDashboardProductMetrics();

    @Query("SELECT p.category.id, COUNT(p) FROM Product p GROUP BY p.category.id")
    List<Object[]> countProductsGroupedByCategory();

    @Query("SELECT p.supplier.id, COUNT(p) FROM Product p WHERE p.supplier IS NOT NULL GROUP BY p.supplier.id")
    List<Object[]> countProductsGroupedBySupplier();
}
