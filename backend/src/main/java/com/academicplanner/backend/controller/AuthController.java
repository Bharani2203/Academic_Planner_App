package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.User;
import com.academicplanner.backend.repository.UserRepository;
import com.academicplanner.backend.security.JwtUtil;
import com.academicplanner.backend.service.SupabaseAuthService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@Slf4j
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final SupabaseAuthService supabaseAuthService;

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody Map<String, String> body) {
        String email = normalize(body.get("email"));
        String password = body.get("password");
        String name = normalize(body.get("name"));

        if (!hasText(email) || !hasText(password) || !hasText(name)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Name, email, and password are required"));
        }

        if (userRepository.existsByEmail(email)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email already exists"));
        }

        try {
            SupabaseAuthService.AuthUser authUser = supabaseAuthService.register(email, password, name);
            User user = saveOrUpdateLocalUser(null, authUser, password, name);
            return ResponseEntity.ok(successResponse(user));
        } catch (SupabaseAuthService.SupabaseAuthException exception) {
            log.warn("Supabase register failed email={} code={} message={} details={}",
                    email,
                    exception.code(),
                    exception.getMessage(),
                    exception.logMessage());

            if (!supabaseAuthService.isConfigured()) {
                User user = saveOrUpdateLocalUser(null, null, password, name, email);
                return ResponseEntity.ok(successResponse(user));
            }

            return ResponseEntity.status(exception.status())
                    .body(Map.of("error", exception.getMessage(), "code", exception.code()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> body) {
        String email = normalize(body.get("email"));
        String password = body.get("password");
        if (!hasText(email) || !hasText(password)) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email and password are required"));
        }

        User localUser = userRepository.findByEmail(email).orElse(null);

        if (supabaseAuthService.isConfigured()) {
            try {
                SupabaseAuthService.AuthUser authUser = supabaseAuthService.signIn(email, password);
                User user = saveOrUpdateLocalUser(localUser, authUser, password, authUser.name(), email);
                return ResponseEntity.ok(successResponse(user));
            } catch (SupabaseAuthService.SupabaseAuthException exception) {
                log.warn("Supabase login failed email={} code={} message={} details={}",
                        email,
                        exception.code(),
                        exception.getMessage(),
                        exception.logMessage());

                if (localUser != null && passwordEncoder.matches(password, localUser.getPassword())) {
                    try {
                        SupabaseAuthService.AuthUser migratedUser =
                                supabaseAuthService.migrateExistingUser(localUser.getEmail(), password, localUser.getName());
                        User user = saveOrUpdateLocalUser(localUser, migratedUser, password, localUser.getName(), email);
                        return ResponseEntity.ok(successResponse(user));
                    } catch (SupabaseAuthService.SupabaseAuthException migrationException) {
                        log.warn("Supabase migration fallback failed email={} code={} message={} details={}",
                                email,
                                migrationException.code(),
                                migrationException.getMessage(),
                                migrationException.logMessage());
                        return ResponseEntity.ok(successResponse(localUser));
                    }
                }

                if (localUser == null && isInvalidCredentialError(exception)) {
                    return ResponseEntity.badRequest().body(Map.of("error", "Invalid credentials"));
                }

                return ResponseEntity.status(exception.status())
                        .body(Map.of("error", exception.getMessage(), "code", exception.code()));
            }
        }

        return userRepository.findByEmail(email)
                .filter(u -> passwordEncoder.matches(password, u.getPassword()))
                .map(u -> ResponseEntity.ok(successResponse(u)))
                .orElse(ResponseEntity.badRequest().body(Map.of("error", "Invalid credentials")));
    }

    private User saveOrUpdateLocalUser(
            User existingUser,
            SupabaseAuthService.AuthUser authUser,
            String rawPassword,
            String requestedName
    ) {
        return saveOrUpdateLocalUser(existingUser, authUser, rawPassword, requestedName,
                authUser != null ? authUser.email() : existingUser != null ? existingUser.getEmail() : null);
    }

    private User saveOrUpdateLocalUser(
            User existingUser,
            SupabaseAuthService.AuthUser authUser,
            String rawPassword,
            String requestedName,
            String fallbackEmail
    ) {
        String email = authUser != null ? authUser.email() : fallbackEmail;
        String name = hasText(requestedName) ? requestedName.trim() : authUser != null ? authUser.name() : null;

        User user = existingUser != null ? existingUser : User.builder()
                .location("Not set")
                .build();

        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(rawPassword));
        if (authUser != null) {
            user.setSupabaseAuthUserId(authUser.id());
        }
        if (hasText(name)) {
            user.setName(name.trim());
        } else if (!hasText(user.getName())) {
            user.setName("");
        }
        if (!hasText(user.getLocation())) {
            user.setLocation("Not set");
        }

        return userRepository.save(user);
    }

    private Map<String, Object> successResponse(User user) {
        String token = jwtUtil.generateToken(user.getId(), user.getEmail());
        return Map.of(
                "token", token,
                "user", Map.of(
                        "id", user.getId(),
                        "email", user.getEmail(),
                        "name", user.getName() != null ? user.getName() : "",
                        "location", user.getLocation() != null ? user.getLocation() : ""));
    }

    private boolean isInvalidCredentialError(SupabaseAuthService.SupabaseAuthException exception) {
        return "invalid_credentials".equalsIgnoreCase(exception.code())
                || "email_not_confirmed".equalsIgnoreCase(exception.code())
                || "SUPABASE_LOGIN_FAILED".equalsIgnoreCase(exception.code())
                || exception.status().is4xxClientError();
    }

    private String normalize(String value) {
        return hasText(value) ? value.trim() : null;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
