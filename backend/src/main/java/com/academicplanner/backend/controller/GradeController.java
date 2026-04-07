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
@RequestMapping("/api/grades")
@RequiredArgsConstructor
public class GradeController {

    private final GradeRepository gradeRepository;
    private final UserRepository userRepository;

    private User getUser(UserDetails ud) {
        return userRepository.findByEmail(ud.getUsername()).orElseThrow();
    }

    @GetMapping
    public ResponseEntity<?> getGrades(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Map<String, Object>> result = gradeRepository.findByUser(user).stream().map(g -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", g.getId());
            m.put("user_id", user.getId());
            m.put("course_id", g.getCourse() != null ? g.getCourse().getId() : null);
            m.put("assessment_name", g.getAssessmentName());
            m.put("grade", g.getGrade());
            m.put("percentage", g.getPercentage());
            m.put("course_name", g.getCourse() != null ? g.getCourse().getName() : null);
            m.put("course_credits", g.getCourse() != null ? g.getCourse().getCredits() : null);
            return m;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }
}
