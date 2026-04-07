package com.academicplanner.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class SupabaseAuthService {

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .build();

    @Value("${supabase.url:}")
    private String supabaseUrl;

    @Value("${supabase.service-role-key:}")
    private String serviceRoleKey;

    public boolean isConfigured() {
        return hasText(supabaseUrl) && hasText(serviceRoleKey);
    }

    public AuthUser register(String email, String password, String name) {
        ensureConfigured();

        Map<String, Object> payload = new HashMap<>();
        payload.put("email", email);
        payload.put("password", password);
        payload.put("email_confirm", true);
        payload.put("user_metadata", Map.of("name", name == null ? "" : name));

        JsonNode response = sendJsonRequest(
                HttpRequest.newBuilder(uri("/auth/v1/admin/users"))
                        .POST(jsonBody(payload))
                        .header("Authorization", "Bearer " + serviceRoleKey),
                HttpStatus.BAD_REQUEST,
                "SUPABASE_REGISTER_FAILED",
                "Could not create the Supabase auth user.");

        return parseAuthUser(response.path("id").asText(null), response.path("email").asText(email), response);
    }

    public AuthUser signIn(String email, String password) {
        ensureConfigured();

        Map<String, Object> payload = Map.of(
                "email", email,
                "password", password
        );

        JsonNode response = sendJsonRequest(
                HttpRequest.newBuilder(uri("/auth/v1/token?grant_type=password"))
                        .POST(jsonBody(payload)),
                HttpStatus.BAD_REQUEST,
                "SUPABASE_LOGIN_FAILED",
                "Invalid credentials.");

        JsonNode userNode = response.path("user");
        return parseAuthUser(userNode.path("id").asText(null), userNode.path("email").asText(email), userNode);
    }

    public AuthUser migrateExistingUser(String email, String password, String name) {
        try {
            return register(email, password, name);
        } catch (SupabaseAuthException exception) {
            if (exception.status() == HttpStatus.BAD_REQUEST || exception.status() == HttpStatus.CONFLICT
                    || exception.status() == HttpStatus.UNPROCESSABLE_ENTITY) {
                return signIn(email, password);
            }
            throw exception;
        }
    }

    private void ensureConfigured() {
        if (isConfigured()) {
            return;
        }

        throw new SupabaseAuthException(
                HttpStatus.SERVICE_UNAVAILABLE,
                "SUPABASE_NOT_CONFIGURED",
                "Supabase auth is not configured on the backend.",
                "Missing Supabase URL or service role key.");
    }

    private JsonNode sendJsonRequest(
            HttpRequest.Builder requestBuilder,
            HttpStatus defaultFailureStatus,
            String defaultFailureCode,
            String defaultFailureMessage
    ) {
        HttpRequest request = requestBuilder
                .timeout(Duration.ofSeconds(30))
                .header("apikey", serviceRoleKey)
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .build();

        HttpResponse<String> response;
        try {
            response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new SupabaseAuthException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "SUPABASE_UNREACHABLE",
                    "Supabase auth is temporarily unavailable.",
                    exception.getMessage());
        } catch (IOException exception) {
            throw new SupabaseAuthException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "SUPABASE_UNREACHABLE",
                    "Supabase auth is temporarily unavailable.",
                    exception.getMessage());
        }

        JsonNode payload = parseJson(response.body());
        HttpStatus status = HttpStatus.resolve(response.statusCode());
        if (status != null && status.is2xxSuccessful()) {
            return payload;
        }

        String message = firstNonBlank(
                text(payload, "msg"),
                text(payload, "message"),
                text(payload, "error_description"),
                text(payload, "error"),
                defaultFailureMessage);
        String code = firstNonBlank(text(payload, "code"), defaultFailureCode);

        throw new SupabaseAuthException(
                status != null ? status : defaultFailureStatus,
                code,
                message,
                payload.toString());
    }

    private JsonNode parseJson(String body) {
        if (!hasText(body)) {
            return objectMapper.createObjectNode();
        }

        try {
            return objectMapper.readTree(body);
        } catch (IOException exception) {
            throw new SupabaseAuthException(
                    HttpStatus.BAD_GATEWAY,
                    "SUPABASE_BAD_RESPONSE",
                    "Supabase auth returned an unreadable response.",
                    exception.getMessage());
        }
    }

    private HttpRequest.BodyPublisher jsonBody(Map<String, Object> payload) {
        try {
            return HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload));
        } catch (IOException exception) {
            throw new SupabaseAuthException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "SUPABASE_REQUEST_SERIALIZATION_FAILED",
                    "Could not prepare the Supabase auth request.",
                    exception.getMessage());
        }
    }

    private URI uri(String path) {
        String normalizedBase = supabaseUrl.endsWith("/") ? supabaseUrl.substring(0, supabaseUrl.length() - 1) : supabaseUrl;
        String normalizedPath = path.startsWith("/") ? path : "/" + path;
        return URI.create(normalizedBase + normalizedPath);
    }

    private AuthUser parseAuthUser(String id, String email, JsonNode node) {
        if (!hasText(id) || !hasText(email)) {
            throw new SupabaseAuthException(
                    HttpStatus.BAD_GATEWAY,
                    "SUPABASE_INVALID_RESPONSE",
                    "Supabase auth did not return a valid user.",
                    node.toString());
        }

        String name = null;
        JsonNode metadata = node.path("user_metadata");
        if (!metadata.isMissingNode()) {
            name = metadata.path("name").asText(null);
        }

        return new AuthUser(id, email, hasText(name) ? name.trim() : null);
    }

    private String text(JsonNode node, String field) {
        JsonNode child = node.path(field);
        return child.isMissingNode() || child.isNull() ? null : child.asText(null);
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (hasText(value)) {
                return value.trim();
            }
        }
        return null;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    public record AuthUser(String id, String email, String name) {
    }

    public static final class SupabaseAuthException extends RuntimeException {
        private final HttpStatus status;
        private final String code;
        private final String logMessage;

        public SupabaseAuthException(HttpStatus status, String code, String message, String logMessage) {
            super(message);
            this.status = status;
            this.code = code;
            this.logMessage = logMessage;
        }

        public HttpStatus status() {
            return status;
        }

        public String code() {
            return code;
        }

        public String logMessage() {
            return logMessage;
        }
    }
}
