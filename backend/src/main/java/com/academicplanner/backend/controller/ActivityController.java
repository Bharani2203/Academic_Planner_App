package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.*;
import com.academicplanner.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/activities")
@RequiredArgsConstructor
public class ActivityController {

    private final ActivityRepository activityRepository;
    private final ActivityTemplateRepository activityTemplateRepository;
    private final UserRepository userRepository;

    private User getUser(UserDetails ud) {
        return userRepository.findByEmail(ud.getUsername()).orElseThrow();
    }

    private int dayBit(java.time.DayOfWeek dow) {
        return switch (dow) {
            case MONDAY -> 1;
            case TUESDAY -> 2;
            case WEDNESDAY -> 4;
            case THURSDAY -> 8;
            case FRIDAY -> 16;
            case SATURDAY -> 32;
            case SUNDAY -> 64;
        };
    }

    private int parseDaysMask(Object value) {
        if (!(value instanceof Iterable<?> iterable)) {
            return 127; // all days
        }
        int mask = 0;
        for (Object item : iterable) {
            int day = -1;
            if (item instanceof Number n) {
                day = n.intValue(); // 1=Mon .. 7=Sun
            } else if (item instanceof String s && !s.isBlank()) {
                try {
                    day = Integer.parseInt(s.trim());
                } catch (NumberFormatException ignored) {
                }
            }
            if (day >= 1 && day <= 7) {
                mask |= 1 << (day - 1);
            }
        }
        return mask == 0 ? 127 : mask;
    }

    @GetMapping
    public ResponseEntity<?> getActivities(@AuthenticationPrincipal UserDetails ud,
            @RequestParam(required = false) String date) {
        User user = getUser(ud);
        String queryDate = (date != null && !date.isBlank()) ? date : LocalDate.now().toString();
        LocalDate queryLocalDate = LocalDate.parse(queryDate);

        List<Activity> activities = new ArrayList<>(activityRepository.findByUserAndDate(user, queryDate));
        Set<Long> existingTemplateIds = activities.stream()
                .map(Activity::getTemplate)
                .filter(Objects::nonNull)
                .map(ActivityTemplate::getId)
                .collect(Collectors.toSet());

        for (ActivityTemplate template : activityTemplateRepository.findByUserAndIsActiveTrue(user)) {
            if (existingTemplateIds.contains(template.getId())) {
                continue;
            }
            LocalDate start = LocalDate.parse(template.getStartDate());
            if (queryLocalDate.isBefore(start)) {
                continue;
            }
            int bit = dayBit(queryLocalDate.getDayOfWeek());
            if ((template.getRepeatDaysMask() & bit) == 0) {
                continue;
            }
            Activity created = activityRepository.save(Activity.builder()
                    .user(user)
                    .template(template)
                    .name(template.getName())
                    .date(queryDate)
                    .completed(false)
                    .build());
            activities.add(created);
        }

        List<Map<String, Object>> result = activities.stream().map(a -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", a.getId());
            m.put("user_id", user.getId());
            m.put("name", a.getName());
            m.put("completed", a.getCompleted() ? 1 : 0);
            m.put("date", a.getDate());
            m.put("template_id", a.getTemplate() != null ? a.getTemplate().getId() : null);
            m.put("repeat_days_mask", a.getTemplate() != null ? a.getTemplate().getRepeatDaysMask() : null);
            return m;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    @PostMapping("/list")
    public ResponseEntity<?> getActivitiesViaPost(@AuthenticationPrincipal UserDetails ud,
            @RequestBody(required = false) Map<String, Object> body) {
        String date = body == null ? null : Objects.toString(body.get("date"), "");
        return getActivities(ud, date);
    }

    @PostMapping
    public ResponseEntity<?> addActivity(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        User user = getUser(ud);
        String name = Objects.toString(body.get("name"), "").trim();
        String date = Objects.toString(body.get("date"), "").trim();
        if (date.isBlank()) {
            date = LocalDate.now().toString();
        }

        String repeat = Objects.toString(body.get("repeat"), "ONCE").trim().toUpperCase(Locale.ROOT);
        if (repeat.equals("ONCE")) {
            Activity activity = activityRepository.save(Activity.builder()
                    .user(user)
                    .name(name)
                    .date(date)
                    .completed(false)
                    .build());
            return ResponseEntity.ok(Map.of(
                    "id", activity.getId(),
                    "name", activity.getName(),
                    "date", activity.getDate(),
                    "completed", 0));
        }

        String startDate = Objects.toString(body.get("startDate"), "").trim();
        if (startDate.isBlank()) {
            startDate = date;
        }
        int daysMask = parseDaysMask(body.get("daysOfWeek"));
        ActivityTemplate template = activityTemplateRepository.save(ActivityTemplate.builder()
                .user(user)
                .name(name)
                .startDate(startDate)
                .repeatDaysMask(daysMask)
                .isActive(true)
                .build());

        // Create today's instance if it should appear on the selected date.
        LocalDate queryLocalDate = LocalDate.parse(date);
        LocalDate start = LocalDate.parse(startDate);
        if (!queryLocalDate.isBefore(start)) {
            int bit = dayBit(queryLocalDate.getDayOfWeek());
            if ((daysMask & bit) != 0) {
                if (activityRepository.findByUserAndTemplateAndDate(user, template, date).isEmpty()) {
                    activityRepository.save(Activity.builder()
                            .user(user)
                            .template(template)
                            .name(name)
                            .date(date)
                            .completed(false)
                            .build());
                }
            }
        }

        return ResponseEntity.ok(Map.of(
                "template_id", template.getId(),
                "name", template.getName(),
                "start_date", template.getStartDate(),
                "repeat_days_mask", template.getRepeatDaysMask(),
                "repeat", "WEEKLY"));
    }

    @PostMapping("/toggle/{id}")
    public ResponseEntity<?> toggleActivity(@AuthenticationPrincipal UserDetails ud,
            @PathVariable Long id) {
        User user = getUser(ud);
        return activityRepository.findByIdAndUser(id, user)
                .map(a -> {
                    a.setCompleted(!a.getCompleted());
                    activityRepository.save(a);
                    return ResponseEntity.ok(Map.of("success", true));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/toggle")
    public ResponseEntity<?> toggleActivityViaPost(@AuthenticationPrincipal UserDetails ud,
            @RequestBody Map<String, Object> body) {
        Object rawId = body.get("id");
        Long id = null;
        if (rawId instanceof Number number) {
            id = number.longValue();
        } else if (rawId instanceof String str && !str.isBlank()) {
            try {
                id = Long.parseLong(str.trim());
            } catch (NumberFormatException ignored) {
            }
        }

        if (id == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Invalid activity id"));
        }

        return toggleActivity(ud, id);
    }
}
