package com.stockify.repository;

import com.stockify.entity.Supplier;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface SupplierRepository extends JpaRepository<Supplier, Long> {
    List<Supplier> findAllByOrderBySupplierNameAsc();

    @Query("SELECT s FROM Supplier s WHERE LOWER(s.supplierName) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "OR LOWER(COALESCE(s.companyName, '')) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "OR LOWER(COALESCE(s.email, '')) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "OR LOWER(COALESCE(s.contactNumber, '')) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "ORDER BY s.supplierName ASC")
    List<Supplier> searchSuppliers(@Param("q") String q);
}
