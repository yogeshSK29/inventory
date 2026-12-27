package com.stockify.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Normalizes PostgreSQL connection URLs (e.g., Supabase postgres:// or postgresql:// URIs)
 * into valid JDBC URLs and ensures SSL + prepareThreshold=0 for PgBouncer/Transaction Pooler.
 * Leaves SQLite and other JDBC URLs untouched.
 */
public class PostgresUrlEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String rawUrl = environment.getProperty("spring.datasource.url");
        if (rawUrl == null || rawUrl.isBlank()) {
            return;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.startsWith("jdbc:sqlite:")) {
            return;
        }

        Map<String, Object> overrides = new HashMap<>();
        String jdbcUrl = trimmed;

        if (trimmed.startsWith("postgres://") || trimmed.startsWith("postgresql://")) {
            try {
                URI uri = new URI(trimmed);
                String host = uri.getHost();
                int port = uri.getPort();
                String path = uri.getPath() != null ? uri.getPath() : "";
                String query = uri.getRawQuery();

                StringBuilder sb = new StringBuilder("jdbc:postgresql://").append(host);
                if (port > 0) {
                    sb.append(":").append(port);
                }
                sb.append(path);
                if (query != null && !query.isBlank()) {
                    sb.append("?").append(query);
                }
                jdbcUrl = sb.toString();

                if (uri.getRawUserInfo() != null && !uri.getRawUserInfo().isBlank()) {
                    String[] parts = uri.getRawUserInfo().split(":", 2);
                    String existingUser = environment.getProperty("spring.datasource.username");
                    if ((existingUser == null || existingUser.isBlank()) && parts.length >= 1) {
                        overrides.put("spring.datasource.username", URLDecoder.decode(parts[0], StandardCharsets.UTF_8));
                    }
                    String existingPass = environment.getProperty("spring.datasource.password");
                    if ((existingPass == null || existingPass.isBlank()) && parts.length == 2) {
                        overrides.put("spring.datasource.password", URLDecoder.decode(parts[1], StandardCharsets.UTF_8));
                    }
                }
            } catch (Exception ignored) {
                // Leave original URL if URI parsing fails; Spring will report the exact error.
                return;
            }
        }

        if (jdbcUrl.startsWith("jdbc:postgresql://")) {
            boolean isLocal = jdbcUrl.contains("://localhost") || jdbcUrl.contains("://127.0.0.1");
            if (!isLocal && !jdbcUrl.contains("sslmode=")) {
                jdbcUrl = appendParam(jdbcUrl, "sslmode=require");
            }
            if (!jdbcUrl.contains("prepareThreshold=")) {
                jdbcUrl = appendParam(jdbcUrl, "prepareThreshold=0");
            }
            if (!jdbcUrl.equals(trimmed)) {
                overrides.put("spring.datasource.url", jdbcUrl);
            }
        }

        if (!overrides.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("stockifyPostgresUrlOverrides", overrides));
        }
    }

    private String appendParam(String url, String param) {
        return url.contains("?") ? url + "&" + param : url + "?" + param;
    }
}
