package com.stockify.repository;

import com.stockify.entity.StockMovement;
import com.stockify.enums.MovementType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long> {

    @Query("SELECT sm FROM StockMovement sm JOIN FETCH sm.product LEFT JOIN FETCH sm.supplier LEFT JOIN FETCH sm.performedBy " +
           "WHERE (:type IS NULL OR sm.movementType = :type) " +
           "AND (:productId IS NULL OR sm.product.id = :productId) " +
           "ORDER BY sm.createdAt DESC")
    List<StockMovement> findFiltered(@Param("type") MovementType type, @Param("productId") Long productId);

    @Query("SELECT sm FROM StockMovement sm JOIN FETCH sm.product LEFT JOIN FETCH sm.supplier " +
           "WHERE sm.performedBy.id = :userId ORDER BY sm.createdAt DESC")
    List<StockMovement> findByPerformedByIdOrderByCreatedAtDesc(@Param("userId") Long userId);
}
