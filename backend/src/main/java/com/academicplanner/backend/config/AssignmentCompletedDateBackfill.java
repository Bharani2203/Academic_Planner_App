package com.academicplanner.backend.config;

import com.academicplanner.backend.repository.AssignmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Component
@ConditionalOnProperty(name = "app.startup-backfills.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class AssignmentCompletedDateBackfill {

    private static final List<String> COMPLETED_STATUSES = List.of("DONE", "COMPLETED");

    private final AssignmentRepository assignmentRepository;

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void backfillCompletedDates() {
        String today = LocalDate.now().toString();
        int updated = assignmentRepository.backfillCompletedDateForCompletedAssignments(today, COMPLETED_STATUSES);
        if (updated > 0) {
            log.info("Backfilled completed_date for {} assignments", updated);
        }
    }
}
