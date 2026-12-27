package com.stockify.config;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Normalizes PostgreSQL connection URLs (e.g., Supabase postgres://, postgresql://, or jdbc:postgresql://)
 * into valid JDBC URLs, safely handling special characters in embedded passwords, and ensures
 * sslmode=require + prepareThreshold=0 for Supabase Session/Transaction Poolers.
 * Leaves SQLite and other JDBC URLs untouched.
 */
public class PostgresUrlEnvironmentPostProcessor implements EnvironmentPostProcessor {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String rawUrl = environment.getProperty("spring.datasource.url");
        if (rawUrl == null || rawUrl.isBlank()) {
            rawUrl = environment.getProperty("DATABASE_URL");
        }
        if (rawUrl == null || rawUrl.isBlank()) {
            return;
        }
        String trimmed = rawUrl.trim();
        if (trimmed.startsWith("jdbc:sqlite:")) {
            return;
        }

        Map<String, Object> overrides = new HashMap<>();
        String jdbcUrl = trimmed;

        String body = null;
        if (trimmed.startsWith("postgres://")) {
            body = trimmed.substring("postgres://".length());
        } else if (trimmed.startsWith("postgresql://")) {
            body = trimmed.substring("postgresql://".length());
        } else if (trimmed.startsWith("jdbc:postgresql://")) {
            body = trimmed.substring("jdbc:postgresql://".length());
        }

        if (body != null) {
            // Split authority from path/query
            int slashIdx = body.indexOf('/');
            String authority = slashIdx >= 0 ? body.substring(0, slashIdx) : body;
            String rest = slashIdx >= 0 ? body.substring(slashIdx) : "";

            // Handle optional embedded user:password@ (use lastIndexOf('@') in case password contains '@')
            int atIdx = authority.lastIndexOf('@');
            String hostPort = authority;
            if (atIdx >= 0) {
                String userInfo = authority.substring(0, atIdx);
                hostPort = authority.substring(atIdx + 1);
                int colonIdx = userInfo.indexOf(':');
                String userPart = colonIdx >= 0 ? userInfo.substring(0, colonIdx) : userInfo;
                String passPart = colonIdx >= 0 ? userInfo.substring(colonIdx + 1) : null;

                String existingUser = environment.getProperty("spring.datasource.username");
                if ((existingUser == null || existingUser.isBlank()) && !userPart.isBlank()) {
                    overrides.put("spring.datasource.username", safeDecode(userPart));
                }
                String existingPass = environment.getProperty("spring.datasource.password");
                if ((existingPass == null || existingPass.isBlank()) && passPart != null && !passPart.isBlank()) {
                    overrides.put("spring.datasource.password", safeDecode(passPart));
                }
            }

            jdbcUrl = "jdbc:postgresql://" + hostPort + rest;

            boolean isLocal = hostPort.startsWith("localhost") || hostPort.startsWith("127.0.0.1");
            if (!isLocal && !jdbcUrl.contains("sslmode=")) {
                jdbcUrl = appendParam(jdbcUrl, "sslmode=require");
            }
            if (!jdbcUrl.contains("prepareThreshold=")) {
                jdbcUrl = appendParam(jdbcUrl, "prepareThreshold=0");
            }
            if (!jdbcUrl.equals(trimmed) || !trimmed.equals(environment.getProperty("spring.datasource.url"))) {
                overrides.put("spring.datasource.url", jdbcUrl);
            }
        }

        if (!overrides.isEmpty()) {
            environment.getPropertySources().addFirst(new MapPropertySource("stockifyPostgresUrlOverrides", overrides));
        }
    }

    private String safeDecode(String value) {
        try {
            return URLDecoder.decode(value, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException ex) {
            return value;
        }
    }

    private String appendParam(String url, String param) {
        return url.contains("?") ? url + "&" + param : url + "?" + param;
    }
}
