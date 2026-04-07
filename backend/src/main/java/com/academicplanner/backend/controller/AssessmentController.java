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
@RequestMapping("/api/assessment")
@RequiredArgsConstructor
public class AssessmentController {

    private final PerformanceService performanceService;
    private final UserRepository userRepository;

    @PostMapping
    public ResponseEntity<PerformanceService.AssessmentMutationResponse> saveAssessment(
            @AuthenticationPrincipal UserDetails userDetails,
            @RequestBody PerformanceService.AssessmentMutationRequest request) {
        return ResponseEntity.ok(performanceService.saveAssessment(getUser(userDetails), request));
    }

    private User getUser(UserDetails userDetails) {
        return userRepository.findByEmail(userDetails.getUsername()).orElseThrow();
    }
}
