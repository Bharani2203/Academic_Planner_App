package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.*;
import com.academicplanner.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/courses")
@RequiredArgsConstructor
public class CourseController {

    private final CourseRepository courseRepository;
    private final CourseScheduleRepository scheduleRepository;
    private final UserRepository userRepository;
    private final AssignmentRepository assignmentRepository;
    private final ExamRepository examRepository;
    private final ExamNoteRepository examNoteRepository;
    private final ExamResourceRepository examResourceRepository;
    private final GradeRepository gradeRepository;
    private final AssessmentRepository assessmentRepository;

    private User getUser(UserDetails ud) {
        return userRepository.findByEmail(ud.getUsername()).orElseThrow();
    }

    // --- Courses ---

    @GetMapping
    public ResponseEntity<?> getCourses(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Map<String, Object>> result = courseRepository.findByUser(user).stream().map(c -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("user_id", user.getId());
            m.put("code", c.getCode());
            m.put("name", c.getName());
            m.put("instructor", c.getInstructor());
            m.put("credits", c.getCredits());
            m.put("color", c.getColor());
            return m;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping
    public ResponseEntity<?> addCourse(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        Course course = Course.builder()
                .user(user)
                .code((String) body.get("code"))
                .name((String) body.get("name"))
                .instructor((String) body.get("instructor"))
                .credits(body.get("credits") != null ? ((Number) body.get("credits")).intValue() : null)
                .color((String) body.get("color"))
                .build();
        course = courseRepository.save(course);
        Map<String, Object> m = new LinkedHashMap<>(body);
        m.put("id", course.getId());
        return ResponseEntity.ok(m);
    }

    @PatchMapping("/{id}")
    public ResponseEntity<?> updateCourse(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        return courseRepository.findByIdAndUser(id, user)
                .map(course -> {
                    if (body.get("code") != null)
                        course.setCode((String) body.get("code"));
                    if (body.get("name") != null)
                        course.setName((String) body.get("name"));
                    if (body.get("instructor") != null)
                        course.setInstructor((String) body.get("instructor"));
                    if (body.get("credits") != null)
                        course.setCredits(((Number) body.get("credits")).intValue());
                    if (body.get("color") != null)
                        course.setColor((String) body.get("color"));
                    courseRepository.save(course);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> deleteCourse(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        return deleteCourseInternal(ud, id);
    }

    @PostMapping("/{id}/delete")
    @Transactional
    public ResponseEntity<?> deleteCourseViaPost(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        return deleteCourseInternal(ud, id);
    }

    @PostMapping("/delete")
    @Transactional
    public ResponseEntity<?> deleteCourseByBody(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        Object rawId = body.get("id");
        Long id = null;

        if (rawId instanceof Number number) {
            id = number.longValue();
        } else if (rawId instanceof String text && !text.isBlank()) {
            try {
                id = Long.parseLong(text);
            } catch (NumberFormatException ignored) {
                id = null;
            }
        }

        if (id == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid course id."));
        }

        return deleteCourseInternal(ud, id);
    }

    private ResponseEntity<?> deleteCourseInternal(UserDetails ud, Long id) {
        User user = getUser(ud);
        return courseRepository.findByIdAndUser(id, user)
                .map(course -> {
                    // Ensure dependent rows are removed first to avoid FK constraint failures.
                    scheduleRepository.deleteAll(scheduleRepository.findByCourse(course));

                    assignmentRepository.deleteAll(assignmentRepository.findByUserAndCourse(user, course));
                    gradeRepository.deleteAll(gradeRepository.findByUserAndCourse(user, course));
                    assessmentRepository.deleteAll(assessmentRepository.findByUserAndCourseOrderByUpdatedAtDesc(user, course));

                    List<Exam> exams = examRepository.findByUserAndCourse(user, course);
                    for (Exam exam : exams) {
                        examNoteRepository.deleteAll(examNoteRepository.findByExamOrderByCreatedAtDesc(exam));
                        examResourceRepository.deleteAll(examResourceRepository.findByExamOrderByCreatedAtDesc(exam));
                    }
                    examRepository.deleteAll(exams);

                    courseRepository.delete(course);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    // --- Schedule ---

    @GetMapping("/schedule")
    public ResponseEntity<?> getSchedule(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Map<String, Object>> result = scheduleRepository.findAllByUserId(user.getId()).stream().map(cs -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", cs.getId());
            m.put("course_id", cs.getCourse().getId());
            m.put("day", cs.getDay());
            m.put("start_time", cs.getStartTime());
            m.put("end_time", cs.getEndTime());
            m.put("room", cs.getRoom());
            m.put("course_name", cs.getCourse().getName());
            m.put("course_color", cs.getCourse().getColor());
            m.put("course_code", cs.getCourse().getCode());
            return m;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping("/{id}/schedule")
    public ResponseEntity<?> addSchedule(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        User user = getUser(ud);
        return courseRepository.findByIdAndUser(id, user)
                .map(course -> {
                    CourseSchedule cs = CourseSchedule.builder()
                            .course(course)
                            .day(body.get("day"))
                            .startTime(body.get("start_time"))
                            .endTime(body.get("end_time"))
                            .room(body.get("room"))
                            .build();
                    cs = scheduleRepository.save(cs);
                    Map<String, Object> m = new LinkedHashMap<>(body);
                    m.put("id", cs.getId());
                    m.put("course_id", id);
                    return ResponseEntity.ok(m);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/schedule/{id}")
    public ResponseEntity<?> updateSchedule(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        return scheduleRepository.findByIdAndUserId(id, user.getId())
                .map(cs -> {
                    if (body.get("day") != null)
                        cs.setDay((String) body.get("day"));
                    if (body.get("start_time") != null)
                        cs.setStartTime((String) body.get("start_time"));
                    if (body.get("end_time") != null)
                        cs.setEndTime((String) body.get("end_time"));
                    if (body.get("room") != null)
                        cs.setRoom((String) body.get("room"));
                    if (body.get("course_id") != null) {
                        Long cId = ((Number) body.get("course_id")).longValue();
                        courseRepository.findByIdAndUser(cId, user).ifPresent(cs::setCourse);
                    }
                    scheduleRepository.save(cs);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/schedule/{id}")
    public ResponseEntity<?> deleteSchedule(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        return deleteScheduleInternal(ud, id);
    }

    @PostMapping("/schedule/{id}/delete")
    public ResponseEntity<?> deleteScheduleViaPost(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        return deleteScheduleInternal(ud, id);
    }

    private ResponseEntity<?> deleteScheduleInternal(UserDetails ud, Long id) {
        User user = getUser(ud);
        return scheduleRepository.findByIdAndUserId(id, user.getId())
                .map(cs -> {
                    scheduleRepository.delete(cs);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
