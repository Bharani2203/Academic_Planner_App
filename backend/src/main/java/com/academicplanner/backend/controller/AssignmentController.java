package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.*;
import com.academicplanner.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.time.LocalDate;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AssignmentController {

    private final AssignmentRepository assignmentRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;

    private User getUser(UserDetails ud) {
        return userRepository.findByEmail(ud.getUsername()).orElseThrow();
    }

    private Long parseLongId(Object value) {
        if (value instanceof Number number) {
            return number.longValue();
        }
        if (value instanceof String str && !str.isBlank()) {
            try {
                return Long.parseLong(str);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private boolean isCompletedStatus(String status) {
        if (status == null) {
            return false;
        }
        String normalized = status.trim().toUpperCase(Locale.ROOT);
        return normalized.equals("DONE") || normalized.equals("COMPLETED");
    }

    @GetMapping("/assignments")
    public ResponseEntity<?> getAssignments(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Map<String, Object>> result = assignmentRepository.findByUserAndIsArchivedFalse(user).stream().map(a -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.getId());
            m.put("user_id", user.getId());
            m.put("course_id", a.getCourse() != null ? a.getCourse().getId() : null);
            m.put("title", a.getTitle());
            m.put("description", a.getDescription());
            m.put("priority", a.getPriority());
            m.put("status", a.getStatus());
            m.put("start_date", a.getStartDate());
            m.put("end_date", a.getEndDate());
            m.put("completed_date", a.getCompletedDate());
            m.put("course_name", a.getCourse() != null ? a.getCourse().getName() : null);
            m.put("course_color", a.getCourse() != null ? a.getCourse().getColor() : null);
            return m;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @GetMapping("/assignments/history")
    public ResponseEntity<?> getAssignmentHistory(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Map<String, Object>> result = assignmentRepository.findByUser(user).stream().map(a -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.getId());
            m.put("user_id", user.getId());
            m.put("course_id", a.getCourse() != null ? a.getCourse().getId() : null);
            m.put("title", a.getTitle());
            m.put("description", a.getDescription());
            m.put("priority", a.getPriority());
            m.put("status", a.getStatus());
            m.put("start_date", a.getStartDate());
            m.put("end_date", a.getEndDate());
            m.put("completed_date", a.getCompletedDate());
            m.put("course_name", a.getCourse() != null ? a.getCourse().getName() : null);
            m.put("course_color", a.getCourse() != null ? a.getCourse().getColor() : null);
            m.put("is_archived", a.isArchived());
            return m;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping("/assignments")
    public ResponseEntity<?> addAssignment(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        Long courseId = parseLongId(body.get("course_id"));
        if (courseId == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid course_id"));
        }

        Course course = courseRepository.findByIdAndUser(courseId, user).orElse(null);
        if (course == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Course not found"));
        }

        String status = (String) body.get("status");
        Assignment assignment = Assignment.builder()
                .user(user)
                .course(course)
                .title((String) body.get("title"))
                .description((String) body.get("description"))
                .priority((String) body.get("priority"))
                .status(status)
                .startDate((String) body.get("start_date"))
                .endDate((String) body.get("end_date"))
                .isArchived(isCompletedStatus(status))
                .completedDate(isCompletedStatus(status) ? LocalDate.now().toString() : null)
                .build();
        assignment = assignmentRepository.save(assignment);
        Map<String, Object> m = new LinkedHashMap<>(body);
        m.put("id", assignment.getId());
        return ResponseEntity.ok(m);
    }

    @PatchMapping("/assignments/{id}")
    public ResponseEntity<?> updateAssignment(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        return updateAssignmentInternal(ud, id, body);
    }

    @PostMapping("/assignments/status")
    public ResponseEntity<?> updateAssignmentStatusByBody(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        Long id = parseLongId(body.get("id"));
        if (id == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid assignment id"));
        }
        return updateAssignmentInternal(ud, id, body);
    }

    private ResponseEntity<?> updateAssignmentInternal(UserDetails ud,
            Long id,
            Map<String, Object> body) {
        User user = getUser(ud);
        return assignmentRepository.findByIdAndUser(id, user)
                .map(a -> {
                    if (body.get("status") != null) {
                        String previousStatus = a.getStatus();
                        String newStatus = (String) body.get("status");
                        a.setStatus(newStatus);
                        if (isCompletedStatus(newStatus)) {
                            a.setArchived(true);
                            a.setCompletedDate(LocalDate.now().toString());
                        } else if (isCompletedStatus(previousStatus)) {
                            a.setArchived(false);
                            a.setCompletedDate(null);
                        }
                    }
                    if (body.get("title") != null)
                        a.setTitle((String) body.get("title"));
                    if (body.get("description") != null)
                        a.setDescription((String) body.get("description"));
                    if (body.get("priority") != null)
                        a.setPriority((String) body.get("priority"));
                    if (body.get("start_date") != null)
                        a.setStartDate((String) body.get("start_date"));
                    if (body.get("end_date") != null)
                        a.setEndDate((String) body.get("end_date"));
                    assignmentRepository.save(a);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
