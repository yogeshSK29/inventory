package com.stockify.repository;

import com.stockify.entity.SaleItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface SaleItemRepository extends JpaRepository<SaleItem, Long> {

    @Query("SELECT si.product.id, si.productNameSnapshot, si.skuSnapshot, SUM(si.quantity), SUM(si.lineTotal) " +
           "FROM SaleItem si WHERE si.sale.saleDate BETWEEN :start AND :end " +
           "GROUP BY si.product.id, si.productNameSnapshot, si.skuSnapshot " +
           "ORDER BY SUM(si.quantity) DESC")
    List<Object[]> findBestSellingProducts(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT COALESCE(si.categoryNameSnapshot, 'Uncategorized'), SUM(si.quantity), SUM(si.lineTotal) " +
           "FROM SaleItem si WHERE si.sale.saleDate BETWEEN :start AND :end " +
           "GROUP BY COALESCE(si.categoryNameSnapshot, 'Uncategorized') " +
           "ORDER BY SUM(si.lineTotal) DESC")
    List<Object[]> findCategoryWiseSales(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);
}
