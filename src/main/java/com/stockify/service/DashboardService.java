package com.stockify.service;

import com.stockify.dto.DashboardDtos.*;
import com.stockify.dto.ProductDtos.ProductResponse;
import com.stockify.dto.SaleDtos.SaleResponse;
import com.stockify.entity.Sale;
import com.stockify.repository.ProductRepository;
import com.stockify.repository.SaleItemRepository;
import com.stockify.repository.SaleRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class DashboardService {

    private final ProductRepository productRepository;
    private final SaleRepository saleRepository;
    private final SaleItemRepository saleItemRepository;

    public DashboardService(ProductRepository productRepository,
                            SaleRepository saleRepository,
                            SaleItemRepository saleItemRepository) {
        this.productRepository = productRepository;
        this.saleRepository = saleRepository;
        this.saleItemRepository = saleItemRepository;
    }

    @Transactional(readOnly = true)
    public DashboardSummaryResponse getSummary() {
        long totalProducts = productRepository.count();
        Long totalQty = productRepository.sumTotalStockQuantity();
        BigDecimal inventoryValue = productRepository.sumTotalInventoryCostValue();
        long lowStockCount = productRepository.countLowStockProducts();
        long outOfStockCount = productRepository.countOutOfStockProducts();

        LocalDate today = LocalDate.now();
        LocalDateTime todayStart = today.atStartOfDay();
        LocalDateTime todayEnd = today.atTime(LocalTime.MAX);
        BigDecimal todaysSales = saleRepository.sumSalesTotalBetween(todayStart, todayEnd);
        Long todaysSalesCount = saleRepository.countSalesBetween(todayStart, todayEnd);

        // Last 7 days sales overview
        LocalDate weekAgo = today.minusDays(6);
        List<Sale> recentSalesForChart = saleRepository.findBySaleDateBetweenOrderBySaleDateDesc(
                weekAgo.atStartOfDay(), todayEnd);

        Map<LocalDate, BigDecimal> dailyMap = new LinkedHashMap<>();
        for (int i = 0; i < 7; i++) {
            dailyMap.put(weekAgo.plusDays(i), BigDecimal.ZERO);
        }
        for (Sale s : recentSalesForChart) {
            LocalDate d = s.getSaleDate().toLocalDate();
            dailyMap.computeIfPresent(d, (k, v) -> v.add(s.getTotalAmount()));
        }

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("dd MMM");
        List<ChartPoint> salesOverview = dailyMap.entrySet().stream()
                .map(e -> new ChartPoint(e.getKey().format(fmt), e.getValue()))
                .toList();

        // Sales by category (last 30 days)
        LocalDateTime monthAgo = today.minusDays(30).atStartOfDay();
        List<Object[]> catRows = saleItemRepository.findCategoryWiseSales(monthAgo, todayEnd);
        List<CategorySalesPoint> salesByCategory = catRows.stream()
                .map(r -> new CategorySalesPoint(
                        (String) r[0],
                        ((Number) r[1]).longValue(),
                        (BigDecimal) r[2]
                ))
                .toList();

        List<ProductResponse> recentProducts = productRepository.findTop5ByOrderByDateAddedDesc()
                .stream()
                .map(ProductService::toResponse)
                .toList();

        List<SaleResponse> recentTransactions = saleRepository.findAllOrderBySaleDateDesc()
                .stream()
                .limit(6)
                .map(SaleService::toSummaryResponse)
                .toList();

        List<ProductResponse> lowStockAlerts = new ArrayList<>();
        productRepository.findOutOfStockProducts().stream().limit(5).map(ProductService::toResponse).forEach(lowStockAlerts::add);
        productRepository.findLowStockProducts().stream().limit(8).map(ProductService::toResponse).forEach(lowStockAlerts::add);

        return new DashboardSummaryResponse(
                totalProducts,
                totalQty != null ? totalQty : 0L,
                inventoryValue != null ? inventoryValue : BigDecimal.ZERO,
                todaysSales != null ? todaysSales : BigDecimal.ZERO,
                todaysSalesCount != null ? todaysSalesCount : 0L,
                lowStockCount,
                outOfStockCount,
                salesOverview,
                salesByCategory,
                recentProducts,
                recentTransactions,
                lowStockAlerts
        );
    }
}
