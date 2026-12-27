package com.stockify.repository;

import com.stockify.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    Optional<Category> findByNameIgnoreCase(String name);
    boolean existsByNameIgnoreCase(String name);
    List<Category> findAllByOrderByNameAsc();
    List<Category> findByNameContainingIgnoreCaseOrderByNameAsc(String name);
}
