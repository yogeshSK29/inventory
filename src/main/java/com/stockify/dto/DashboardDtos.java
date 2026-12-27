package com.stockify.dto;

import java.math.BigDecimal;
import java.util.List;

public class DashboardDtos {

    public record ChartPoint(String label, BigDecimal value) {}

    public record CategorySalesPoint(String categoryName, Long quantitySold, BigDecimal revenue) {}

    public record BestSellerItem(Long productId, String productName, String sku, Long quantitySold, BigDecimal revenue) {}

    public record DashboardSummaryResponse(
            long totalProducts,
            long totalStockQuantity,
            BigDecimal totalInventoryValue,
            BigDecimal todaysSales,
            long todaysSalesCount,
            long lowStockProducts,
            long outOfStockProducts,
            List<ChartPoint> salesOverview,
            List<CategorySalesPoint> salesByCategory,
            List<ProductDtos.ProductResponse> recentlyAddedProducts,
            List<SaleDtos.SaleResponse> recentTransactions,
            List<ProductDtos.ProductResponse> lowStockAlerts
    ) {}
}
