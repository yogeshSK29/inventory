package com.stockify.repository;

import com.stockify.entity.Sale;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface SaleRepository extends JpaRepository<Sale, Long> {

    @Query("SELECT DISTINCT s FROM Sale s LEFT JOIN FETCH s.items LEFT JOIN FETCH s.soldBy WHERE s.id = :id")
    Optional<Sale> findByIdWithItems(@Param("id") Long id);

    @Query("SELECT DISTINCT s FROM Sale s LEFT JOIN FETCH s.soldBy ORDER BY s.saleDate DESC")
    List<Sale> findAllOrderBySaleDateDesc();

    @Query("SELECT DISTINCT s FROM Sale s LEFT JOIN FETCH s.soldBy WHERE s.saleDate BETWEEN :start AND :end ORDER BY s.saleDate DESC")
    List<Sale> findBySaleDateBetweenOrderBySaleDateDesc(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT COALESCE(SUM(s.totalAmount), 0) FROM Sale s WHERE s.saleDate BETWEEN :start AND :end")
    BigDecimal sumSalesTotalBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    @Query("SELECT COUNT(s) FROM Sale s WHERE s.saleDate BETWEEN :start AND :end")
    Long countSalesBetween(@Param("start") LocalDateTime start, @Param("end") LocalDateTime end);

    List<Sale> findBySoldByIdOrderBySaleDateDesc(Long userId);
}
