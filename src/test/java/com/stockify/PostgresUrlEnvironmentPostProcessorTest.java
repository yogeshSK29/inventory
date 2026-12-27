package com.stockify;

import com.stockify.config.PostgresUrlEnvironmentPostProcessor;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.mock.env.MockEnvironment;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class PostgresUrlEnvironmentPostProcessorTest {

    private final PostgresUrlEnvironmentPostProcessor processor = new PostgresUrlEnvironmentPostProcessor();

    @Test
    void normalizesSupabasePostgresUriToJdbcWithSslAndPrepareThreshold() {
        MockEnvironment env = new MockEnvironment();
        env.getPropertySources().addFirst(new MapPropertySource("test", Map.of(
                "spring.datasource.url", "postgresql://postgres.abc:myPass@aws-0-ap-south-1.pooler.supabase.com:6543/postgres"
        )));

        processor.postProcessEnvironment(env, new SpringApplication());

        assertThat(env.getProperty("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&prepareThreshold=0");
        assertThat(env.getProperty("spring.datasource.username")).isEqualTo("postgres.abc");
        assertThat(env.getProperty("spring.datasource.password")).isEqualTo("myPass");
    }

    @Test
    void addsSslAndPrepareThresholdToJdbcPostgresUrl() {
        MockEnvironment env = new MockEnvironment();
        env.setProperty("spring.datasource.url", "jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:6543/postgres");

        processor.postProcessEnvironment(env, new SpringApplication());

        assertThat(env.getProperty("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&prepareThreshold=0");
    }

    @Test
    void handlesSpecialCharactersInSupabasePasswordAndJdbcUserInfo() {
        MockEnvironment env = new MockEnvironment();
        env.getPropertySources().addFirst(new MapPropertySource("test", Map.of(
                "spring.datasource.url", "postgresql://postgres.mumbai:P@ss#Word1@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"
        )));

        processor.postProcessEnvironment(env, new SpringApplication());

        assertThat(env.getProperty("spring.datasource.url"))
                .isEqualTo("jdbc:postgresql://aws-0-ap-south-1.pooler.supabase.com:5432/postgres?sslmode=require&prepareThreshold=0");
        assertThat(env.getProperty("spring.datasource.username")).isEqualTo("postgres.mumbai");
        assertThat(env.getProperty("spring.datasource.password")).isEqualTo("P@ss#Word1");
    }

    @Test
    void leavesSqliteUrlUntouched() {
        MockEnvironment env = new MockEnvironment();
        String sqlite = "jdbc:sqlite:./data/stockify.db?journal_mode=WAL&busy_timeout=5000&foreign_keys=ON";
        env.setProperty("spring.datasource.url", sqlite);

        processor.postProcessEnvironment(env, new SpringApplication());

        assertThat(env.getProperty("spring.datasource.url")).isEqualTo(sqlite);
    }
}
