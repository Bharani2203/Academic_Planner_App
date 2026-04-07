package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.Exam;
import com.academicplanner.backend.model.TimetableEntry;
import com.academicplanner.backend.model.User;
import com.academicplanner.backend.repository.ExamRepository;
import com.academicplanner.backend.repository.TimetableEntryRepository;
import com.academicplanner.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/timetable")
@RequiredArgsConstructor
public class TimetableController {

    private final TimetableEntryRepository timetableEntryRepository;
    private final ExamRepository examRepository;
    private final UserRepository userRepository;

    private User getUser(UserDetails ud) {
        return userRepository.findByEmail(ud.getUsername()).orElseThrow();
    }

    private String deriveTimeSlot(String time) {
        if (time == null || time.isBlank()) {
            return "Morning";
        }

        try {
            int hour = Integer.parseInt(time.substring(0, 2));
            if (hour < 12) return "Morning";
            if (hour < 17) return "Afternoon";
            return "Evening";
        } catch (Exception ignored) {
            return "Morning";
        }
    }

    private LocalDate parseDateOrMax(String raw) {
        try {
            return LocalDate.parse(raw);
        } catch (DateTimeParseException ignored) {
            return LocalDate.MAX;
        }
    }

    private Map<String, Object> toMap(TimetableEntry entry) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", entry.getId());
        m.put("subjectName", entry.getSubjectName());
        m.put("date", entry.getDate());
        m.put("dayLabel", entry.getDayLabel());
        m.put("timeSlot", entry.getTimeSlot());
        m.put("time", entry.getStartTime() != null && !entry.getStartTime().isBlank() ? entry.getStartTime() : entry.getTime());
        m.put("duration", entry.getDuration());
        m.put("startTime", entry.getStartTime() != null ? entry.getStartTime() : entry.getTime());
        m.put("endTime", entry.getEndTime());
        m.put("repeatType", entry.getRepeatType() != null && !entry.getRepeatType().isBlank() ? entry.getRepeatType() : "single");
        m.put("repeatDay", entry.getRepeatDay());
        m.put("venue", entry.getVenue());
        m.put("source", entry.getSource());
        return m;
    }

    private TimetableEntry buildEntryFromBody(User user, Map<String, Object> body) {
        String startTime = body.get("startTime") instanceof String ? ((String) body.get("startTime")).trim() : "";
        String endTime = body.get("endTime") instanceof String ? ((String) body.get("endTime")).trim() : "";
        String time = body.get("time") instanceof String ? ((String) body.get("time")).trim() : startTime;
        String date = body.get("date") instanceof String ? ((String) body.get("date")).trim() : "";
        String dayLabel = body.get("dayLabel") instanceof String ? ((String) body.get("dayLabel")).trim() : "";
        String timeSlot = body.get("timeSlot") instanceof String ? ((String) body.get("timeSlot")).trim() : deriveTimeSlot(startTime.isBlank() ? time : startTime);
        String repeatType = body.get("repeatType") instanceof String ? ((String) body.get("repeatType")).trim() : "single";
        String repeatDay = body.get("repeatDay") instanceof String ? ((String) body.get("repeatDay")).trim() : "";

        return TimetableEntry.builder()
                .user(user)
                .subjectName(body.get("subjectName") instanceof String ? ((String) body.get("subjectName")).trim() : "")
                .date(date)
                .dayLabel(dayLabel)
                .timeSlot(timeSlot.isBlank() ? "Morning" : timeSlot)
                .time(time)
                .duration(body.get("duration") instanceof String ? ((String) body.get("duration")).trim() : "")
                .startTime(startTime.isBlank() ? time : startTime)
                .endTime(endTime)
                .repeatType(repeatType.isBlank() ? "single" : repeatType)
                .repeatDay(repeatDay)
                .venue(body.get("venue") instanceof String ? ((String) body.get("venue")).trim() : "")
                .source(body.get("source") instanceof String ? ((String) body.get("source")).trim() : "manual")
                .build();
    }

    @GetMapping
    public ResponseEntity<?> getTimetable(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Map<String, Object>> result = timetableEntryRepository.findByUserOrderByDateAscTimeSlotAsc(user)
                .stream()
                .map(this::toMap)
                .collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping
    public ResponseEntity<?> addTimetableEntry(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        TimetableEntry entry = buildEntryFromBody(user, body);

        if (entry.getSubjectName().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Subject name is required."));
        }

        String repeatType = entry.getRepeatType() != null ? entry.getRepeatType().trim().toLowerCase() : "single";
        if (repeatType.equals("single") && entry.getDate().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Subject name and date are required."));
        }
        if (repeatType.equals("weekly") && (entry.getRepeatDay() == null || entry.getRepeatDay().isBlank())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Please select a weekday for weekly repeat."));
        }

        entry = timetableEntryRepository.save(entry);
        return ResponseEntity.ok(toMap(entry));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<?> updateTimetableEntry(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        return timetableEntryRepository.findByIdAndUser(id, user)
                .map(entry -> {
                    if (body.get("subjectName") instanceof String value) entry.setSubjectName(value.trim());
                    if (body.get("date") instanceof String value) entry.setDate(value.trim());
                    if (body.get("dayLabel") instanceof String value) entry.setDayLabel(value.trim());
                    if (body.get("time") instanceof String value) entry.setTime(value.trim());
                    if (body.get("duration") instanceof String value) entry.setDuration(value.trim());
                    if (body.get("startTime") instanceof String value) {
                        entry.setStartTime(value.trim());
                        entry.setTime(value.trim());
                    }
                    if (body.get("endTime") instanceof String value) entry.setEndTime(value.trim());
                    if (body.get("repeatType") instanceof String value) entry.setRepeatType(value.trim());
                    if (body.get("repeatDay") instanceof String value) entry.setRepeatDay(value.trim());
                    if (body.get("venue") instanceof String value) entry.setVenue(value.trim());
                    if (body.get("source") instanceof String value) entry.setSource(value.trim());
                    if (body.get("timeSlot") instanceof String value && !value.trim().isBlank()) {
                        entry.setTimeSlot(value.trim());
                    } else if (body.containsKey("time") || body.containsKey("startTime")) {
                        String baseTime = entry.getStartTime() != null && !entry.getStartTime().isBlank() ? entry.getStartTime() : entry.getTime();
                        entry.setTimeSlot(deriveTimeSlot(baseTime));
                    }

                    timetableEntryRepository.save(entry);
                    return ResponseEntity.ok(toMap(entry));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteTimetableEntry(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        return deleteTimetableEntryInternal(ud, id);
    }

    @PostMapping("/{id}/delete")
    public ResponseEntity<?> deleteTimetableEntryViaPost(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        return deleteTimetableEntryInternal(ud, id);
    }

    private ResponseEntity<?> deleteTimetableEntryInternal(UserDetails ud, Long id) {
        User user = getUser(ud);
        return timetableEntryRepository.findByIdAndUser(id, user)
                .map(entry -> {
                    timetableEntryRepository.delete(entry);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/generate")
    @Transactional
    public ResponseEntity<?> generateTimetable(@AuthenticationPrincipal UserDetails ud) {
        User user = getUser(ud);
        List<Exam> exams = new ArrayList<>(examRepository.findByUser(user));
        exams.sort(Comparator.comparing((Exam exam) -> parseDateOrMax(exam.getDate())));

        timetableEntryRepository.deleteByUser(user);

        List<TimetableEntry> generated = exams.stream()
                .map(exam -> {
                    String subjectName = exam.getCourse() != null && exam.getCourse().getName() != null
                            ? exam.getCourse().getName()
                            : exam.getName();
                    String date = exam.getDate() != null ? exam.getDate() : "";
                    String dayLabel;
                    try {
                        dayLabel = LocalDate.parse(date).getDayOfWeek().name();
                        dayLabel = dayLabel.substring(0, 1) + dayLabel.substring(1).toLowerCase();
                    } catch (Exception ignored) {
                        dayLabel = "";
                    }

                    return TimetableEntry.builder()
                            .user(user)
                            .subjectName(subjectName)
                            .date(date)
                            .dayLabel(dayLabel)
                            .timeSlot("Morning")
                            .time("")
                            .duration("")
                            .startTime("")
                            .endTime("")
                            .repeatType("single")
                            .repeatDay("")
                            .venue(exam.getRoom() != null ? exam.getRoom() : "")
                            .source("generated")
                            .build();
                })
                .collect(Collectors.toList());

        if (!generated.isEmpty()) {
            timetableEntryRepository.saveAll(generated);
        }

        List<Map<String, Object>> result = timetableEntryRepository.findByUserOrderByDateAscTimeSlotAsc(user)
                .stream()
                .map(this::toMap)
                .collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }
}
