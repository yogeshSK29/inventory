package com.stockify.service;

import com.stockify.dto.DashboardDtos.BestSellerItem;
import com.stockify.dto.DashboardDtos.CategorySalesPoint;
import com.stockify.dto.ProductDtos.ProductResponse;
import com.stockify.dto.SaleDtos.SaleResponse;
import com.stockify.entity.Sale;
import com.stockify.repository.ProductRepository;
import com.stockify.repository.SaleItemRepository;
import com.stockify.repository.SaleRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class ReportService {

    private final SaleRepository saleRepository;
    private final SaleItemRepository saleItemRepository;
    private final ProductRepository productRepository;

    public ReportService(SaleRepository saleRepository,
                         SaleItemRepository saleItemRepository,
                         ProductRepository productRepository) {
        this.saleRepository = saleRepository;
        this.saleItemRepository = saleItemRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSalesReport(LocalDate startDate, LocalDate endDate) {
        LocalDate end = endDate != null ? endDate : LocalDate.now();
        LocalDate start = startDate != null ? startDate : end.minusDays(30);

        LocalDateTime startDt = start.atStartOfDay();
        LocalDateTime endDt = end.atTime(LocalTime.MAX);

        List<Sale> sales = saleRepository.findBySaleDateBetweenOrderBySaleDateDesc(startDt, endDt);
        BigDecimal totalRevenue = sales.stream()
                .map(Sale::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalDiscount = sales.stream()
                .map(Sale::getDiscount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<BestSellerItem> bestSellers = saleItemRepository.findBestSellingProducts(startDt, endDt)
                .stream()
                .map(r -> new BestSellerItem(
                        ((Number) r[0]).longValue(),
                        (String) r[1],
                        (String) r[2],
                        ((Number) r[3]).longValue(),
                        (BigDecimal) r[4]
                ))
                .toList();

        List<CategorySalesPoint> categorySales = saleItemRepository.findCategoryWiseSales(startDt, endDt)
                .stream()
                .map(r -> new CategorySalesPoint(
                        (String) r[0],
                        ((Number) r[1]).longValue(),
                        (BigDecimal) r[2]
                ))
                .toList();

        List<SaleResponse> transactions = sales.stream()
                .map(SaleService::toSummaryResponse)
                .toList();

        Map<String, Object> result = new HashMap<>();
        result.put("startDate", start);
        result.put("endDate", end);
        result.put("totalOrders", sales.size());
        result.put("totalRevenue", totalRevenue);
        result.put("totalDiscount", totalDiscount);
        result.put("transactions", transactions);
        result.put("bestSellers", bestSellers);
        result.put("categorySales", categorySales);
        return result;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getInventoryReport() {
        List<ProductResponse> allProducts = productRepository.findAll(Sort.by("name").ascending())
                .stream()
                .map(ProductService::toResponse)
                .toList();
        List<ProductResponse> lowStock = productRepository.findLowStockProducts()
                .stream()
                .map(ProductService::toResponse)
                .toList();
        List<ProductResponse> outOfStock = productRepository.findOutOfStockProducts()
                .stream()
                .map(ProductService::toResponse)
                .toList();

        BigDecimal costValue = productRepository.sumTotalInventoryCostValue();
        BigDecimal retailValue = productRepository.sumTotalInventoryRetailValue();
        Long totalUnits = productRepository.sumTotalStockQuantity();

        Map<String, Object> result = new HashMap<>();
        result.put("totalProducts", allProducts.size());
        result.put("totalUnits", totalUnits != null ? totalUnits : 0L);
        result.put("totalCostValue", costValue != null ? costValue : BigDecimal.ZERO);
        result.put("totalRetailValue", retailValue != null ? retailValue : BigDecimal.ZERO);
        result.put("potentialProfit", (retailValue != null ? retailValue : BigDecimal.ZERO)
                .subtract(costValue != null ? costValue : BigDecimal.ZERO));
        result.put("products", allProducts);
        result.put("lowStockProducts", lowStock);
        result.put("outOfStockProducts", outOfStock);
        return result;
    }
}
