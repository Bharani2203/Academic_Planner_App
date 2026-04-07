package com.academicplanner.backend.config;

import com.academicplanner.backend.model.Assessment;
import com.academicplanner.backend.model.AssessmentType;
import com.academicplanner.backend.model.Grade;
import com.academicplanner.backend.repository.AssessmentRepository;
import com.academicplanner.backend.repository.GradeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@ConditionalOnProperty(name = "app.startup-backfills.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class AssessmentBackfill {

    private final AssessmentRepository assessmentRepository;
    private final GradeRepository gradeRepository;

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void backfillAssessmentsFromGrades() {
        int createdCount = 0;

        for (Grade grade : gradeRepository.findAll()) {
            if (grade.getUser() == null || grade.getCourse() == null || grade.getAssessmentName() == null || grade.getAssessmentName().isBlank()) {
                continue;
            }

            AssessmentType type = inferAssessmentType(grade.getAssessmentName());
            boolean alreadyExists = assessmentRepository.existsByUserAndCourseAndNameIgnoreCaseAndType(
                    grade.getUser(),
                    grade.getCourse(),
                    grade.getAssessmentName().trim(),
                    type);

            if (alreadyExists) {
                continue;
            }

            assessmentRepository.save(Assessment.builder()
                    .user(grade.getUser())
                    .course(grade.getCourse())
                    .type(type)
                    .name(grade.getAssessmentName().trim())
                    .scoreObtained(grade.getPercentage() != null ? grade.getPercentage() : 0.0)
                    .maxScore(100.0)
                    .weight(defaultWeight(type))
                    .build());
            createdCount += 1;
        }

        if (createdCount > 0) {
            log.info("Backfilled {} assessments from legacy grades", createdCount);
        }
    }

    private AssessmentType inferAssessmentType(String name) {
        String normalized = name.toLowerCase();
        if (normalized.contains("quiz")) {
            return AssessmentType.QUIZ;
        }
        if (normalized.contains("assignment") || normalized.contains("homework") || normalized.contains("project")) {
            return AssessmentType.ASSIGNMENT;
        }
        return AssessmentType.EXAM;
    }

    private double defaultWeight(AssessmentType type) {
        return switch (type) {
            case EXAM -> 40.0;
            case QUIZ -> 20.0;
            case ASSIGNMENT -> 15.0;
        };
    }
}
