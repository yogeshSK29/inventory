package com.stockify;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class StockifyIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private MockHttpSession loginAs(String username, String password) throws Exception {
        String body = objectMapper.writeValueAsString(java.util.Map.of("username", username, "password", password));
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andReturn();
        return (MockHttpSession) result.getRequest().getSession(false);
    }

    @Test
    void fullEndToEndWorkflowTest() throws Exception {
        // 0. Health check confirms backend & database connectivity
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.database").value("UP"));

        // 1. Admin login (both username and email work)
        MockHttpSession adminSession = loginAs("admin", "Admin@123");
        loginAs("admin@stockify.local", "Admin@123");

        // 2. Create Category
        MvcResult catRes = mockMvc.perform(post("/api/categories")
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Electronics\",\"description\":\"Gadgets\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        long catId = objectMapper.readTree(catRes.getResponse().getContentAsString()).get("id").asLong();

        // 3. Create Supplier
        MvcResult supRes = mockMvc.perform(post("/api/suppliers")
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"supplierName\":\"Apex Distributors\",\"contactNumber\":\"9998887776\",\"companyName\":\"Apex Pvt Ltd\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        long supId = objectMapper.readTree(supRes.getResponse().getContentAsString()).get("id").asLong();

        // 4. Create Product
        String prodJson = String.format(
                "{\"name\":\"Wireless Mouse\",\"sku\":\"WM-001\",\"categoryId\":%d,\"supplierId\":%d,\"purchasePrice\":300,\"sellingPrice\":550,\"availableQuantity\":10,\"minStockLevel\":3}",
                catId, supId);
        MvcResult prodRes = mockMvc.perform(post("/api/products")
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(prodJson))
                .andExpect(status().isCreated())
                .andReturn();
        long prodId = objectMapper.readTree(prodRes.getResponse().getContentAsString()).get("id").asLong();

        // Duplicate SKU must fail
        mockMvc.perform(post("/api/products")
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(prodJson))
                .andExpect(status().isConflict());

        // 5. Stock In (+5 -> 15)
        mockMvc.perform(post("/api/stock/in")
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"productId\":%d,\"quantity\":5,\"notes\":\"Restock\"}", prodId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.newQuantity").value(15));

        // 6. Stock Out (-2 -> 13) & Negative Stock Prevention
        mockMvc.perform(post("/api/stock/out")
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"productId\":%d,\"quantity\":2,\"reason\":\"Damaged\"}", prodId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.newQuantity").value(13));

        mockMvc.perform(post("/api/stock/out")
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"productId\":%d,\"quantity\":100,\"reason\":\"Damaged\"}", prodId)))
                .andExpect(status().isBadRequest());

        // 7. Create Staff Account & Verify Staff Restrictions
        mockMvc.perform(post("/api/staff")
                        .session(adminSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"username\":\"cashier1\",\"fullName\":\"Riya Sharma\",\"email\":\"riya@stockify.local\",\"password\":\"Staff@123\",\"active\":true}"))
                .andExpect(status().isCreated());

        MockHttpSession staffSession = loginAs("cashier1", "Staff@123");

        // Staff forbidden from staff management & product creation
        mockMvc.perform(get("/api/staff").session(staffSession)).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/products").session(staffSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(prodJson))
                .andExpect(status().isForbidden());

        // 8. Staff completes a POS sale of 11 units (13 -> 2, triggers LOW_STOCK notification since min=3)
        MvcResult saleRes = mockMvc.perform(post("/api/sales")
                        .session(staffSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"items\":[{\"productId\":%d,\"quantity\":11}],\"discount\":50,\"paymentMethod\":\"UPI\"}", prodId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.totalAmount").value(6000.00))
                .andReturn();
        JsonNode saleJson = objectMapper.readTree(saleRes.getResponse().getContentAsString());
        assertThat(saleJson.get("invoiceNumber").asText()).startsWith("INV-");

        // Verify stock decreased to 2 and status is LOW_STOCK
        mockMvc.perform(get("/api/products/" + prodId).session(staffSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.availableQuantity").value(2))
                .andExpect(jsonPath("$.stockStatus").value("LOW_STOCK"));

        // Verify overselling is blocked
        mockMvc.perform(post("/api/sales")
                        .session(staffSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(String.format("{\"items\":[{\"productId\":%d,\"quantity\":5}],\"discount\":0,\"paymentMethod\":\"CASH\"}", prodId)))
                .andExpect(status().isBadRequest());

        // 9. Verify Dashboard & Reports & Notifications
        mockMvc.perform(get("/api/dashboard").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProducts").value(1))
                .andExpect(jsonPath("$.lowStockProducts").value(1));

        mockMvc.perform(get("/api/reports/inventory").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalUnits").value(2));

        mockMvc.perform(get("/api/notifications").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").isNumber());
    }
}
