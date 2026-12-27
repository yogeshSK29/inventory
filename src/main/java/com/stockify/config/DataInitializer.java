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

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository userRepository;
    private final AppSettingsRepository appSettingsRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${stockify.init.admin.username:admin}")
    private String adminUsername;

    @Value("${stockify.init.admin.password:}")
    private String adminPassword;

    @Value("${stockify.init.admin.email:admin@stockify.local}")
    private String adminEmail;

    @Value("${stockify.init.admin.full-name:System Administrator}")
    private String adminFullName;

    @Value("${stockify.init.seed-sample-data:true}")
    private boolean seedSampleData;

    @Value("${stockify.init.seed-demo-if-empty:true}")
    private boolean seedDemoIfEmpty;

    @Value("${stockify.init.admin.reset:false}")
    private boolean resetAdminOnStartup;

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
        } catch (Exception ex) {
            log.warn("Skipped default settings initialization: {}", ex.getMessage());
        }

        try {
            initializeOrSyncAdmin();
        } catch (Exception ex) {
            log.warn("Skipped admin initialization: {}", ex.getMessage());
        }

        // Seed demo categories & products strictly once when catalog is completely empty
        if (seedSampleData || (seedDemoIfEmpty && categoryRepository.count() == 0 && productRepository.count() == 0)) {
            try {
                seedDemoCategoriesAndProducts();
            } catch (Exception ex) {
                log.warn("Skipped sample data seeding: {}", ex.getMessage());
            }
        }
    }

    private void initializeOrSyncAdmin() {
        String safeUsername = sanitizeAdminUsername(adminUsername, adminPassword);
        String trimmedEmail = (adminEmail != null && !adminEmail.isBlank())
                ? adminEmail.trim() : "admin@stockify.local";
        String trimmedFullName = (adminFullName != null && !adminFullName.isBlank())
                ? adminFullName.trim() : "System Administrator";

        Optional<User> existing = userRepository.findByUsernameIgnoreCase(safeUsername)
                .or(() -> userRepository.findByEmailIgnoreCase(trimmedEmail));

        if (existing.isEmpty()) {
            List<User> admins = userRepository.findByRoleOrderByCreatedAtDesc(Role.ADMIN);
            if (!admins.isEmpty()) {
                existing = Optional.of(admins.get(0));
            }
        }

        if (existing.isEmpty()) {
            if (adminPassword == null || adminPassword.isBlank()) {
                log.warn("Admin user does not exist and STOCKIFY_ADMIN_PASSWORD is empty; skipping admin creation.");
                return;
            }
            User admin = new User();
            admin.setUsername(safeUsername);
            admin.setFullName(trimmedFullName);
            admin.setEmail(trimmedEmail);
            admin.setPasswordHash(passwordEncoder.encode(adminPassword));
            admin.setRole(Role.ADMIN);
            admin.setActive(true);
            userRepository.save(admin);
            log.info("Initialized default admin account.");
            return;
        }

        User admin = existing.get();
        boolean modified = false;

        // Security guard: if the stored username accidentally equals the user's password
        // (or contains password-like '%' characters when it shouldn't), repair it to 'admin'
        if (passwordEncoder.matches(admin.getUsername(), admin.getPasswordHash())
                || (adminPassword != null && !adminPassword.isBlank() && admin.getUsername().equals(adminPassword))) {
            if (userRepository.findByUsernameIgnoreCase("admin").isEmpty() || "admin".equalsIgnoreCase(admin.getUsername())) {
                admin.setUsername("admin");
                modified = true;
                log.info("Repaired administrator username so it does not match the password.");
            }
        }

        if (resetAdminOnStartup) {
            if (adminPassword == null || adminPassword.isBlank()) {
                log.warn("STOCKIFY_ADMIN_RESET is enabled, but STOCKIFY_ADMIN_PASSWORD is empty; skipping admin reset.");
            } else {
                admin.setUsername(safeUsername);
                admin.setEmail(trimmedEmail);
                admin.setFullName(trimmedFullName);
                admin.setPasswordHash(passwordEncoder.encode(adminPassword));
                admin.setRole(Role.ADMIN);
                admin.setActive(true);
                modified = true;
                log.info("Synchronized existing admin account credentials from environment configuration.");
            }
        }

        if (modified) {
            userRepository.save(admin);
        }
    }

    private String sanitizeAdminUsername(String rawUsername, String rawPassword) {
        if (rawUsername == null || rawUsername.isBlank()) {
            return "admin";
        }
        String trimmed = rawUsername.trim();
        // Never allow the configured password to be saved as the username
        if (rawPassword != null && !rawPassword.isBlank() && trimmed.equals(rawPassword)) {
            return "admin";
        }
        return trimmed;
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

        seedProduct("Wireless Mouse", "ELC-WM-001", categoryMap.get("Electronics"),
                "Ergonomic 2.4GHz optical wireless mouse with silent clicks", "350.00", "499.00", 25, 5);
        seedProduct("USB Keyboard", "ELC-KB-002", categoryMap.get("Electronics"),
                "Full-size spill-resistant wired USB keyboard for office use", "450.00", "699.00", 3, 5);
        seedProduct("Bluetooth Speaker", "ELC-BS-003", categoryMap.get("Electronics"),
                "Portable Bluetooth 5.0 speaker with 10-hour battery backup", "800.00", "1199.00", 15, 5);
        seedProduct("Notebook", "STN-NB-004", categoryMap.get("Stationery"),
                "A4 ruled spiral notebook, 200 pages premium 70 GSM paper", "35.00", "50.00", 100, 20);
        seedProduct("Ball Pen Pack", "STN-BP-005", categoryMap.get("Stationery"),
                "Pack of 10 smooth-flow blue ink ballpoint pens", "40.00", "60.00", 50, 10);
        seedProduct("College Bag", "ACC-CB-006", categoryMap.get("Accessories"),
                "Water-resistant 30L backpack with padded laptop compartment", "450.00", "699.00", 12, 5);
        seedProduct("Water Bottle", "ACC-WB-007", categoryMap.get("Accessories"),
                "1-litre BPA-free insulated stainless steel water bottle", "120.00", "199.00", 2, 5);
        seedProduct("Rice 5kg", "GRC-RC-008", categoryMap.get("Groceries"),
                "Premium aged basmati rice, 5kg family pack", "250.00", "320.00", 30, 10);
        seedProduct("Sugar 1kg", "GRC-SG-009", categoryMap.get("Groceries"),
                "Refined crystal white sugar, 1kg hygienically packed", "40.00", "50.00", 40, 10);
        seedProduct("Cotton T-Shirt", "CLT-TS-010", categoryMap.get("Clothing"),
                "100% combed cotton crew-neck casual t-shirt", "200.00", "299.00", 18, 5);
    }

    private void seedProduct(String name, String sku, Category category, String description,
                             String purchasePrice, String sellingPrice,
                             int quantity, int minStockLevel) {
        if (productRepository.existsBySkuIgnoreCase(sku)) {
            return;
        }
        Product product = new Product();
        product.setName(name);
        product.setSku(sku);
        product.setCategory(category);
        product.setDescription(description);
        product.setPurchasePrice(new BigDecimal(purchasePrice));
        product.setSellingPrice(new BigDecimal(sellingPrice));
        product.setAvailableQuantity(quantity);
        product.setMinStockLevel(minStockLevel);
        Product saved = productRepository.save(product);
        saved.setProductCode(String.format("PRD-%04d", saved.getId()));
        productRepository.save(saved);
    }
}
