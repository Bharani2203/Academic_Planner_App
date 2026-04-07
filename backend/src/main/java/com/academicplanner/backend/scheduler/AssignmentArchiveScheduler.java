package com.academicplanner.backend.scheduler;

import com.academicplanner.backend.repository.AssignmentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class AssignmentArchiveScheduler {

    private final AssignmentRepository assignmentRepository;

    private static final List<String> COMPLETED_STATUSES = List.of("DONE", "COMPLETED");

    @Scheduled(cron = "0 0 2 * * *")
    @Transactional
    public void archiveCompletedPastDueAssignments() {
        String today = LocalDate.now().toString();
        int archivedCount = assignmentRepository.archiveCompletedAssignmentsBefore(today, COMPLETED_STATUSES);
        if (archivedCount > 0) {
            log.info("Archived {} assignments (completed + endDate < {})", archivedCount, today);
        }
    }
}
