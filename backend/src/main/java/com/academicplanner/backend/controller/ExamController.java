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
@RequestMapping("/api")
@RequiredArgsConstructor
public class ExamController {

    private final ExamRepository examRepository;
    private final ExamNoteRepository examNoteRepository;
    private final ExamResourceRepository examResourceRepository;
    private final CourseRepository courseRepository;
    private final GradeRepository gradeRepository;
    private final NotificationRepository notificationRepository;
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

    private Map<String, Object> toExamMap(User user, Exam exam) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", exam.getId());
        m.put("user_id", user.getId());
        m.put("course_id", exam.getCourse() != null ? exam.getCourse().getId() : null);
        m.put("name", exam.getName());
        m.put("date", exam.getDate());
        m.put("room", exam.getRoom());
        m.put("course_name", exam.getCourse() != null ? exam.getCourse().getName() : null);
        m.put("course_color", exam.getCourse() != null ? exam.getCourse().getColor() : null);
        return m;
    }

    private Double parseScore(Object value) {
        if (value instanceof Number number) {
            return number.doubleValue();
        }
        if (value instanceof String str && !str.isBlank()) {
            try {
                return Double.parseDouble(str);
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }

    private Exam getOwnedExam(User user, Long id) {
        if (id == null) {
            return null;
        }

        return examRepository.findById(id)
                .filter(exam -> Objects.equals(exam.getUser().getId(), user.getId()))
                .orElse(null);
    }

    private List<Map<String, Object>> toExamNotes(Exam exam) {
        return examNoteRepository.findByExamOrderByCreatedAtDesc(exam)
                .stream()
                .map(note -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", note.getId());
                    m.put("exam_id", exam.getId());
                    m.put("content", note.getContent());
                    m.put("created_at", note.getCreatedAt());
                    return m;
                })
                .collect(Collectors.toList());
    }

    private List<Map<String, Object>> toExamResources(Exam exam) {
        return examResourceRepository.findByExamOrderByCreatedAtDesc(exam)
                .stream()
                .map(resource -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", resource.getId());
                    m.put("exam_id", exam.getId());
                    m.put("type", resource.getType());
                    m.put("url", resource.getUrl());
                    m.put("name", resource.getName());
                    m.put("created_at", resource.getCreatedAt());
                    return m;
                })
                .collect(Collectors.toList());
    }

    // --- Exams ---

    @GetMapping("/exams")
    public ResponseEntity<?> getExams(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Map<String, Object>> result = examRepository.findByUser(user).stream()
                .map(e -> toExamMap(user, e))
                .collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping("/exams")
    public ResponseEntity<?> addExam(@AuthenticationPrincipal UserDetails ud,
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

        Exam exam = Exam.builder()
                .user(user)
                .course(course)
                .name((String) body.get("name"))
                .date((String) body.get("date"))
                .room((String) body.get("room"))
                .build();
        exam = examRepository.save(exam);
        Map<String, Object> m = new LinkedHashMap<>(body);
        m.put("id", exam.getId());
        return ResponseEntity.ok(m);
    }

    @PatchMapping("/exams/{id}")
    public ResponseEntity<?> updateExam(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        Optional<Exam> found = examRepository.findById(id);
        if (found.isEmpty() || !Objects.equals(found.get().getUser().getId(), user.getId())) {
            return ResponseEntity.notFound().build();
        }

        Exam exam = found.get();

        if (body.containsKey("course_id")) {
            Long courseId = parseLongId(body.get("course_id"));
            if (courseId == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Invalid course_id"));
            }
            Course course = courseRepository.findByIdAndUser(courseId, user).orElse(null);
            if (course == null) {
                return ResponseEntity.badRequest().body(Map.of("error", "Course not found"));
            }
            exam.setCourse(course);
        }

        if (body.containsKey("name")) {
            exam.setName((String) body.get("name"));
        }
        if (body.containsKey("date")) {
            exam.setDate((String) body.get("date"));
        }
        if (body.containsKey("room")) {
            exam.setRoom((String) body.get("room"));
        }

        exam = examRepository.save(exam);
        return ResponseEntity.ok(toExamMap(user, exam));
    }

    @DeleteMapping("/exams/{id}")
    public ResponseEntity<?> deleteExam(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        return deleteExamInternal(ud, id);
    }

    @PostMapping("/exams/{id}/delete")
    public ResponseEntity<?> deleteExamViaPost(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        return deleteExamInternal(ud, id);
    }

    private ResponseEntity<?> deleteExamInternal(UserDetails ud, Long id) {
        User user = getUser(ud);
        Optional<Exam> found = examRepository.findById(id);
        if (found.isEmpty() || !Objects.equals(found.get().getUser().getId(), user.getId())) {
            return ResponseEntity.notFound().build();
        }

        Exam exam = found.get();
        examNoteRepository.deleteByExam(exam);
        examResourceRepository.deleteByExam(exam);
        examRepository.delete(exam);
        return ResponseEntity.ok(Map.of("success", true));
    }

    @PostMapping("/exams/{id}/complete")
    @Transactional
    public ResponseEntity<?> completeExam(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        Optional<Exam> found = examRepository.findById(id);
        if (found.isEmpty() || !Objects.equals(found.get().getUser().getId(), user.getId())) {
            return ResponseEntity.notFound().build();
        }

        Double score = parseScore(body.get("score"));
        if (score == null || score < 0 || score > 100) {
            return ResponseEntity.badRequest().body(Map.of("error", "Score must be a number between 0 and 100."));
        }

        Exam exam = found.get();
        double gradeOnFourScale = Math.round((score / 25.0) * 100.0) / 100.0;

        Grade grade = Grade.builder()
                .user(user)
                .course(exam.getCourse())
                .assessmentName(exam.getName())
                .grade(gradeOnFourScale)
                .percentage(score)
                .build();
        gradeRepository.save(grade);

        notificationRepository.save(Notification.builder()
                .user(user)
                .title("Exam saved to grades")
                .message(exam.getName() + " was completed with a score of " + Math.round(score) + "%.")
                .isRead(false)
                .build());

        examNoteRepository.deleteByExam(exam);
        examResourceRepository.deleteByExam(exam);
        examRepository.delete(exam);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Exam saved to grades",
                "grade", Map.of(
                        "course_id", exam.getCourse() != null ? exam.getCourse().getId() : null,
                        "assessment_name", exam.getName(),
                        "grade", gradeOnFourScale,
                        "percentage", score)));
    }

    // --- Exam Notes ---

    @GetMapping("/exams/{id}/notes")
    public ResponseEntity<?> getExamNotes(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        User user = getUser(ud);
        Exam exam = getOwnedExam(user, id);
        if (exam == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(toExamNotes(exam));
    }

    @PostMapping("/exam-notes/list")
    public ResponseEntity<?> getExamNotesViaPost(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        Long examId = parseLongId(body.get("exam_id"));
        Exam exam = getOwnedExam(user, examId);
        if (exam == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(toExamNotes(exam));
    }

    @PostMapping("/exams/notes/list")
    public ResponseEntity<?> getExamNotesViaExamAlias(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        return getExamNotesViaPost(ud, body);
    }

    @PostMapping("/exams/{id}/notes")
    public ResponseEntity<?> addExamNote(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        User user = getUser(ud);
        Exam exam = getOwnedExam(user, id);
        if (exam == null) {
            return ResponseEntity.notFound().build();
        }

        ExamNote note = ExamNote.builder()
                .exam(exam)
                .content(body.get("content"))
                .build();
        note = examNoteRepository.save(note);
        return ResponseEntity.ok(Map.of("id", note.getId(), "content", note.getContent()));
    }

    @PostMapping("/exam-notes/add")
    public ResponseEntity<?> addExamNoteViaPost(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        Long examId = parseLongId(body.get("exam_id"));
        Exam exam = getOwnedExam(user, examId);
        if (exam == null) {
            return ResponseEntity.notFound().build();
        }

        String content = body.get("content") instanceof String str ? str : null;
        ExamNote note = ExamNote.builder()
                .exam(exam)
                .content(content)
                .build();
        note = examNoteRepository.save(note);
        return ResponseEntity.ok(Map.of("id", note.getId(), "content", note.getContent()));
    }

    @PostMapping("/exams/notes/add")
    public ResponseEntity<?> addExamNoteViaExamAlias(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        return addExamNoteViaPost(ud, body);
    }

    @PatchMapping("/exam-notes/{id}")
    public ResponseEntity<?> updateExamNote(@PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return examNoteRepository.findById(id)
                .map(note -> {
                    note.setContent(body.get("content"));
                    examNoteRepository.save(note);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/exam-notes/{id}")
    public ResponseEntity<?> deleteExamNote(@PathVariable Long id) {
        return deleteExamNoteInternal(id);
    }

    @PostMapping("/exam-notes/{id}/delete")
    public ResponseEntity<?> deleteExamNoteViaPost(@PathVariable Long id) {
        return deleteExamNoteInternal(id);
    }

    private ResponseEntity<?> deleteExamNoteInternal(Long id) {
        if (examNoteRepository.existsById(id)) {
            examNoteRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("success", true));
        }
        return ResponseEntity.notFound().build();
    }

    // --- Exam Resources ---

    @GetMapping("/exams/{id}/resources")
    public ResponseEntity<?> getExamResources(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        User user = getUser(ud);
        Exam exam = getOwnedExam(user, id);
        if (exam == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(toExamResources(exam));
    }

    @PostMapping("/exam-resources/list")
    public ResponseEntity<?> getExamResourcesViaPost(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        Long examId = parseLongId(body.get("exam_id"));
        Exam exam = getOwnedExam(user, examId);
        if (exam == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(toExamResources(exam));
    }

    @PostMapping("/exams/resources/list")
    public ResponseEntity<?> getExamResourcesViaAlias(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        return getExamResourcesViaPost(ud, body);
    }

    @PostMapping("/exams/{id}/resources")
    public ResponseEntity<?> addExamResource(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        User user = getUser(ud);
        Exam exam = getOwnedExam(user, id);
        if (exam == null) {
            return ResponseEntity.notFound().build();
        }

        ExamResource resource = ExamResource.builder()
                .exam(exam)
                .type(body.get("type"))
                .url(body.get("url"))
                .name(body.get("name"))
                .build();
        resource = examResourceRepository.save(resource);
        return ResponseEntity.ok(Map.of(
                "id", resource.getId(),
                "type", resource.getType(),
                "url", resource.getUrl(),
                "name", resource.getName()));
    }

    @PostMapping("/exam-resources/add")
    public ResponseEntity<?> addExamResourceViaPost(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        Long examId = parseLongId(body.get("exam_id"));
        Exam exam = getOwnedExam(user, examId);
        if (exam == null) {
            return ResponseEntity.notFound().build();
        }

        String type = body.get("type") instanceof String str ? str : null;
        String url = body.get("url") instanceof String str ? str : null;
        String name = body.get("name") instanceof String str ? str : null;

        ExamResource resource = ExamResource.builder()
                .exam(exam)
                .type(type)
                .url(url)
                .name(name)
                .build();
        resource = examResourceRepository.save(resource);
        return ResponseEntity.ok(Map.of(
                "id", resource.getId(),
                "type", resource.getType(),
                "url", resource.getUrl(),
                "name", resource.getName()));
    }

    @PostMapping("/exams/resources/add")
    public ResponseEntity<?> addExamResourceViaAlias(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        return addExamResourceViaPost(ud, body);
    }

    @DeleteMapping("/exam-resources/{id}")
    public ResponseEntity<?> deleteExamResource(@PathVariable Long id) {
        return deleteExamResourceInternal(id);
    }

    @PostMapping("/exam-resources/{id}/delete")
    public ResponseEntity<?> deleteExamResourceViaPost(@PathVariable Long id) {
        return deleteExamResourceInternal(id);
    }

    private ResponseEntity<?> deleteExamResourceInternal(Long id) {
        if (examResourceRepository.existsById(id)) {
            examResourceRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("success", true));
        }
        return ResponseEntity.notFound().build();
    }
}
