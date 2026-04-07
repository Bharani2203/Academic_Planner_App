package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.*;
import com.academicplanner.backend.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/notes")
@RequiredArgsConstructor
@Slf4j
public class NoteController {

    private final NoteRepository noteRepository;
    private final UserRepository userRepository;

    private User getUser(UserDetails ud) {
        return userRepository.findByEmail(ud.getUsername()).orElseThrow();
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private String normalizeDate(String value) {
        if (!hasText(value)) {
            throw new DateTimeParseException("Date is required", String.valueOf(value), 0);
        }

        return LocalDate.parse(value.trim()).toString();
    }

    private Optional<LocalDate> tryParseDate(String value) {
        if (!hasText(value)) {
            return Optional.empty();
        }

        try {
            return Optional.of(LocalDate.parse(value.trim()));
        } catch (DateTimeParseException exception) {
            log.warn("Skipping note with invalid stored date: {}", value);
            return Optional.empty();
        }
    }

    private Map<String, Object> toResponse(Note note, User user) {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("id", note.getId());
        response.put("user_id", user.getId());
        response.put("date", note.getDate());
        response.put("content", note.getContent());
        return response;
    }

    @GetMapping
    public ResponseEntity<?> getNotes(@AuthenticationPrincipal UserDetails ud,
            @RequestParam(required = false) String date,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        try {
            User user = getUser(ud);
            List<Note> notes;

            if (hasText(date)) {
                notes = noteRepository.findByUserAndDate(user, normalizeDate(date));
            } else if (hasText(from) && hasText(to)) {
                LocalDate requestedFrom = LocalDate.parse(from.trim());
                LocalDate requestedTo = LocalDate.parse(to.trim());
                LocalDate rangeStart = requestedFrom.isAfter(requestedTo) ? requestedTo : requestedFrom;
                LocalDate rangeEnd = requestedFrom.isAfter(requestedTo) ? requestedFrom : requestedTo;

                notes = noteRepository.findByUserOrderByDateDesc(user).stream()
                        .filter(note -> tryParseDate(note.getDate())
                                .map(noteDate -> !noteDate.isBefore(rangeStart) && !noteDate.isAfter(rangeEnd))
                                .orElse(false))
                        .collect(Collectors.toList());
            } else {
                notes = List.of();
            }

            List<Map<String, Object>> result = notes.stream()
                    .map(note -> toResponse(note, user))
                    .collect(Collectors.toList());

            return ResponseEntity.ok(result);
        } catch (DateTimeParseException exception) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid date format. Use yyyy-MM-dd."));
        } catch (Exception exception) {
            log.error("Failed to load notes", exception);
            return ResponseEntity.status(500).body(Map.of("error", "Could not load notes."));
        }
    }

    @PostMapping
    public ResponseEntity<?> saveNote(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, String> body) {
        try {
            User user = getUser(ud);
            String date = normalizeDate(body.get("date"));
            String content = body.getOrDefault("content", "");

            Note note = noteRepository.findFirstByUserAndDate(user, date)
                    .orElseGet(() -> Note.builder()
                            .user(user)
                            .date(date)
                            .build());

            note.setDate(date);
            note.setContent(content == null ? "" : content);
            noteRepository.save(note);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "date", date,
                    "content", note.getContent()
            ));
        } catch (DateTimeParseException exception) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid date format. Use yyyy-MM-dd."));
        } catch (Exception exception) {
            log.error("Failed to save note", exception);
            return ResponseEntity.status(500).body(Map.of("error", "Could not save note."));
        }
    }
}
