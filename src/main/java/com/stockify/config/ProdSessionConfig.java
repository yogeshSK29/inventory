package com.stockify.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.session.jdbc.config.annotation.web.http.EnableJdbcHttpSession;
import org.springframework.session.web.http.CookieSerializer;
import org.springframework.session.web.http.DefaultCookieSerializer;

/**
 * Production session persistence backed by Supabase PostgreSQL (SPRING_SESSION / SPRING_SESSION_ATTRIBUTES).
 * Ensures login sessions survive across multiple Vercel backend container instances and cold starts.
 */
@Configuration
@Profile("prod")
@EnableJdbcHttpSession(maxInactiveIntervalInSeconds = 28800)
public class ProdSessionConfig {

    private static final Logger log = LoggerFactory.getLogger(ProdSessionConfig.class);

    @Bean
    public CookieSerializer cookieSerializer() {
        DefaultCookieSerializer serializer = new DefaultCookieSerializer();
        serializer.setCookieName("STOCKIFY_SESSION");
        serializer.setCookiePath("/");
        serializer.setUseHttpOnlyCookie(true);
        serializer.setUseSecureCookie(true);
        serializer.setSameSite("Lax");
        serializer.setCookieMaxAge(28800); // 8 hours
        log.info("Configured production Spring Session JDBC (cookie=STOCKIFY_SESSION, maxAge=8h, Secure, HttpOnly, SameSite=Lax).");
        return serializer;
    }
}
