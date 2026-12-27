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
        long totalProducts = 0L;
        long totalQty = 0L;
        BigDecimal inventoryValue = BigDecimal.ZERO;
        long lowStockCount = 0L;
        long outOfStockCount = 0L;

        List<Object[]> metricRows = productRepository.getDashboardProductMetrics();
        if (!metricRows.isEmpty()) {
            Object[] m = metricRows.get(0);
            totalProducts = m[0] != null ? ((Number) m[0]).longValue() : 0L;
            totalQty = m[1] != null ? ((Number) m[1]).longValue() : 0L;
            if (m[2] instanceof BigDecimal bd) {
                inventoryValue = bd;
            } else if (m[2] instanceof Number num) {
                inventoryValue = BigDecimal.valueOf(num.doubleValue());
            }
            lowStockCount = m[3] != null ? ((Number) m[3]).longValue() : 0L;
            outOfStockCount = m[4] != null ? ((Number) m[4]).longValue() : 0L;
        }

        LocalDate today = LocalDate.now();
        LocalDateTime todayEnd = today.atTime(LocalTime.MAX);
        LocalDate weekAgo = today.minusDays(6);

        // Single query for last 7 days sales; compute today's metrics in-memory (saves 2 DB round-trips)
        List<Sale> recentSalesForChart = saleRepository.findBySaleDateBetweenOrderBySaleDateDesc(
                weekAgo.atStartOfDay(), todayEnd);

        BigDecimal todaysSales = BigDecimal.ZERO;
        long todaysSalesCount = 0L;
        Map<LocalDate, BigDecimal> dailyMap = new LinkedHashMap<>();
        for (int i = 0; i < 7; i++) {
            dailyMap.put(weekAgo.plusDays(i), BigDecimal.ZERO);
        }
        for (Sale s : recentSalesForChart) {
            LocalDate d = s.getSaleDate().toLocalDate();
            dailyMap.computeIfPresent(d, (k, v) -> v.add(s.getTotalAmount()));
            if (d.equals(today)) {
                todaysSales = todaysSales.add(s.getTotalAmount());
                todaysSalesCount++;
            }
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

        List<SaleResponse> recentTransactions = recentSalesForChart.size() >= 6
                ? recentSalesForChart.stream().limit(6).map(SaleService::toSummaryResponse).toList()
                : saleRepository.findAllOrderBySaleDateDesc().stream().limit(6).map(SaleService::toSummaryResponse).toList();

        List<ProductResponse> lowStockAlerts = productRepository.findAllStockAlertProducts()
                .stream()
                .limit(12)
                .map(ProductService::toResponse)
                .toList();

        return new DashboardSummaryResponse(
                totalProducts,
                totalQty,
                inventoryValue,
                todaysSales,
                todaysSalesCount,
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
