package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.*;
import com.academicplanner.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;

    private User getUser(UserDetails ud) {
        return userRepository.findByEmail(ud.getUsername()).orElseThrow();
    }

    @GetMapping
    public ResponseEntity<?> getNotifications(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Map<String, Object>> result = notificationRepository.findByUserOrderByTimestampDesc(user).stream()
                .map(n -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", n.getId());
                    m.put("user_id", user.getId());
                    m.put("title", n.getTitle());
                    m.put("message", n.getMessage());
                    m.put("timestamp", n.getTimestamp());
                    m.put("is_read", n.getIsRead() ? 1 : 0);
                    return m;
                }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<?> markRead(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        User user = getUser(ud);
        return notificationRepository.findByIdAndUser(id, user)
                .map(n -> {
                    n.setIsRead(true);
                    notificationRepository.save(n);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/read-all")
    public ResponseEntity<?> markAllRead(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        notificationRepository.findByUserOrderByTimestampDesc(user).forEach(n -> {
            n.setIsRead(true);
            notificationRepository.save(n);
        });
        return ResponseEntity.ok(Map.of("success", true));
    }
}
