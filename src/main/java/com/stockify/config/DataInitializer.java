package com.stockify.config;

import com.stockify.entity.AppSettings;
import com.stockify.entity.Category;
import com.stockify.entity.Product;
import com.stockify.entity.User;
import com.stockify.enums.Role;
import com.stockify.repository.AppSettingsRepository;
import com.stockify.repository.CategoryRepository;
import com.stockify.repository.ProductRepository;
import com.stockify.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final AppSettingsRepository appSettingsRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${stockify.init.admin.username}")
    private String adminUsername;

    @Value("${stockify.init.admin.password}")
    private String adminPassword;

    @Value("${stockify.init.admin.email}")
    private String adminEmail;

    @Value("${stockify.init.admin.full-name}")
    private String adminFullName;

    @Value("${stockify.init.seed-sample-data:true}")
    private boolean seedSampleData;

    public DataInitializer(UserRepository userRepository,
                           AppSettingsRepository appSettingsRepository,
                           CategoryRepository categoryRepository,
                           ProductRepository productRepository,
                           PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.appSettingsRepository = appSettingsRepository;
        this.categoryRepository = categoryRepository;
        this.productRepository = productRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        try {
            if (appSettingsRepository.count() == 0) {
                AppSettings settings = new AppSettings();
                settings.setBusinessName("Stockify Retail");
                settings.setContactEmail("support@stockify.local");
                settings.setContactPhone("+91 98765 43210");
                settings.setAddress("123 Market Street, Retail Hub");
                settings.setCurrencySymbol("₹");
                appSettingsRepository.save(settings);
                log.info("Initialized default application settings.");
            }

            if (adminUsername != null && !adminUsername.isBlank()) {
                String trimmedUsername = adminUsername.trim();
                String trimmedEmail = (adminEmail != null && !adminEmail.isBlank())
                        ? adminEmail.trim() : "admin@stockify.local";

                boolean existsByUsername = userRepository.findByUsernameIgnoreCase(trimmedUsername).isPresent();
                boolean existsByEmail = userRepository.findByEmailIgnoreCase(trimmedEmail).isPresent();

                if (!existsByUsername && !existsByEmail) {
                    if (adminPassword == null || adminPassword.isBlank()) {
                        log.warn("Admin user '{}' does not exist and STOCKIFY_ADMIN_PASSWORD is empty; skipping admin creation.", trimmedUsername);
                    } else {
                        User admin = new User();
                        admin.setUsername(trimmedUsername);
                        admin.setFullName(adminFullName != null && !adminFullName.isBlank() ? adminFullName.trim() : "System Administrator");
                        admin.setEmail(trimmedEmail);
                        admin.setPasswordHash(passwordEncoder.encode(adminPassword));
                        admin.setRole(Role.ADMIN);
                        admin.setActive(true);
                        userRepository.save(admin);
                        log.info("Initialized default admin account with username '{}'.", admin.getUsername());
                    }
                }
            }

            if (seedSampleData) {
                seedDemoCategoriesAndProducts();
            }
        } catch (Exception ex) {
            log.error("Startup data initialization failed (application will continue so /api/health can report status): {}", ex.getMessage());
        }
    }

    private void seedDemoCategoriesAndProducts() {
        Map<String, String> demoCategories = new LinkedHashMap<>();
        demoCategories.put("Electronics", "Electronic devices and computer peripherals");
        demoCategories.put("Stationery", "Notebooks, pens, and office or school supplies");
        demoCategories.put("Groceries", "Everyday grocery essentials and staples");
        demoCategories.put("Clothing", "Apparel and casual wear");
        demoCategories.put("Accessories", "Daily carry bags, bottles, and personal accessories");

        Map<String, Category> categoryMap = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : demoCategories.entrySet()) {
            Category category = categoryRepository.findByNameIgnoreCase(entry.getKey())
                    .orElseGet(() -> {
                        Category c = new Category();
                        c.setName(entry.getKey());
                        c.setDescription(entry.getValue());
                        return categoryRepository.save(c);
                    });
            categoryMap.put(entry.getKey(), category);
        }

        seedProduct("Wireless Mouse", "ELC-WM-001", categoryMap.get("Electronics"), "350.00", "499.00", 25, 5);
        seedProduct("USB Keyboard", "ELC-KB-002", categoryMap.get("Electronics"), "450.00", "699.00", 3, 5);
        seedProduct("Bluetooth Speaker", "ELC-BS-003", categoryMap.get("Electronics"), "800.00", "1199.00", 15, 5);
        seedProduct("Notebook", "STN-NB-004", categoryMap.get("Stationery"), "35.00", "50.00", 100, 20);
        seedProduct("Ball Pen Pack", "STN-BP-005", categoryMap.get("Stationery"), "40.00", "60.00", 50, 10);
        seedProduct("College Bag", "ACC-CB-006", categoryMap.get("Accessories"), "450.00", "699.00", 12, 5);
        seedProduct("Water Bottle", "ACC-WB-007", categoryMap.get("Accessories"), "120.00", "199.00", 2, 5);
        seedProduct("Rice 5kg", "GRC-RC-008", categoryMap.get("Groceries"), "250.00", "320.00", 30, 10);
        seedProduct("Sugar 1kg", "GRC-SG-009", categoryMap.get("Groceries"), "40.00", "50.00", 40, 10);
        seedProduct("Cotton T-Shirt", "CLT-TS-010", categoryMap.get("Clothing"), "200.00", "299.00", 18, 5);
    }

    private void seedProduct(String name, String sku, Category category,
                             String purchasePrice, String sellingPrice,
                             int quantity, int minStockLevel) {
        if (productRepository.existsBySkuIgnoreCase(sku)) {
            return;
        }
        Product product = new Product();
        product.setName(name);
        product.setSku(sku);
        product.setCategory(category);
        product.setPurchasePrice(new BigDecimal(purchasePrice));
        product.setSellingPrice(new BigDecimal(sellingPrice));
        product.setAvailableQuantity(quantity);
        product.setMinStockLevel(minStockLevel);
        Product saved = productRepository.save(product);
        saved.setProductCode(String.format("PRD-%04d", saved.getId()));
        productRepository.save(saved);
    }
}
