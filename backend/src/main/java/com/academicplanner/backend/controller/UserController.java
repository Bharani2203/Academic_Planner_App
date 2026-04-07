package com.academicplanner.backend.controller;

import com.academicplanner.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/user")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepository;

    @PatchMapping("/profile")
    public ResponseEntity<?> updateProfile(@AuthenticationPrincipal UserDetails userDetails,
            @RequestBody Map<String, String> body) {
        String name = body.get("name");
        String location = body.get("location");

        return userRepository.findByEmail(userDetails.getUsername())
                .map(user -> {
                    if (name != null)
                        user.setName(name);
                    if (location != null)
                        user.setLocation(location);
                    userRepository.save(user);
                    return ResponseEntity.ok(Map.of(
                            "success", true,
                            "user", Map.of("name", user.getName(), "location", user.getLocation())));
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
