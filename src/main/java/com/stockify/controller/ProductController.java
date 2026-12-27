package com.stockify.controller;

import com.stockify.config.CustomUserDetails;
import com.stockify.dto.ProductDtos.ProductRequest;
import com.stockify.dto.ProductDtos.ProductResponse;
import com.stockify.entity.User;
import com.stockify.exception.BusinessValidationException;
import com.stockify.repository.UserRepository;
import com.stockify.service.ProductService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;
    private final UserRepository userRepository;

    public ProductController(ProductService productService, UserRepository userRepository) {
        this.productService = productService;
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<Page<ProductResponse>> list(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(defaultValue = "dateAdded") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        return ResponseEntity.ok(productService.getFiltered(search, categoryId, page, size, sortBy, sortDir));
    }

    @GetMapping("/all")
    public ResponseEntity<List<ProductResponse>> listAll() {
        return ResponseEntity.ok(productService.getAllForSelect());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ProductResponse> getById(@PathVariable Long id) {
        return ResponseEntity.ok(productService.getById(id));
    }

    @PostMapping
    public ResponseEntity<ProductResponse> create(@Valid @RequestBody ProductRequest request,
                                                  Authentication authentication) {
        CustomUserDetails details = (CustomUserDetails) authentication.getPrincipal();
        User currentUser = userRepository.findById(details.getId()).orElse(null);
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.create(request, currentUser));
    }

    @PutMapping("/{id}")
    public ResponseEntity<ProductResponse> update(@PathVariable Long id,
                                                  @Valid @RequestBody ProductRequest request) {
        return ResponseEntity.ok(productService.update(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> delete(@PathVariable Long id) {
        productService.delete(id);
        return ResponseEntity.ok(Map.of("message", "Product deleted successfully."));
    }

    @PostMapping("/upload-image")
    public ResponseEntity<Map<String, String>> uploadImage(@RequestParam("file") MultipartFile file) throws IOException {
        if (file.isEmpty()) {
            throw new BusinessValidationException("Please select an image file.");
        }
        String contentType = file.getContentType();
        if (contentType == null || !contentType.startsWith("image/")) {
            throw new BusinessValidationException("Only image files are allowed.");
        }
        String original = file.getOriginalFilename() != null ? file.getOriginalFilename() : "img.png";
        String ext = original.contains(".") ? original.substring(original.lastIndexOf('.')) : ".png";
        String filename = UUID.randomUUID() + ext;
        Path uploadPath = Paths.get("./uploads").toAbsolutePath().normalize();
        Files.createDirectories(uploadPath);
        Files.copy(file.getInputStream(), uploadPath.resolve(filename));
        return ResponseEntity.ok(Map.of("imageUrl", "/uploads/" + filename));
    }
}
