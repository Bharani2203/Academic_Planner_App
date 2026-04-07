package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.User;
import com.academicplanner.backend.repository.UserRepository;
import com.academicplanner.backend.service.PerformanceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/performance")
@RequiredArgsConstructor
public class PerformanceController {

    private final PerformanceService performanceService;
    private final UserRepository userRepository;

    @GetMapping("/overview")
    public ResponseEntity<PerformanceService.OverviewResponse> getOverview(@AuthenticationPrincipal UserDetails userDetails) {
        return ResponseEntity.ok(performanceService.getOverview(getUser(userDetails)));
    }

    @GetMapping("/course/{courseId}")
    public ResponseEntity<PerformanceService.CoursePerformanceDetailResponse> getCourseDetail(
            @AuthenticationPrincipal UserDetails userDetails,
            @PathVariable Long courseId) {
        return ResponseEntity.ok(performanceService.getCourseDetail(getUser(userDetails), courseId));
    }

    private User getUser(UserDetails userDetails) {
        return userRepository.findByEmail(userDetails.getUsername()).orElseThrow();
    }
}
