package com.academicplanner.backend.config;

import com.academicplanner.backend.model.*;
import com.academicplanner.backend.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
@ConditionalOnProperty(name = "app.seed-demo-data.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
@Slf4j
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final AssignmentRepository assignmentRepository;
    private final ExamRepository examRepository;
    private final NotificationRepository notificationRepository;
    private final GradeRepository gradeRepository;
    private final ActivityRepository activityRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) {
        // Only seed if no users exist
        if (userRepository.count() > 0) {
            log.info("Data already seeded – skipping.");
            return;
        }

        log.info("Seeding demo data...");

        // --- User ---
        User student = userRepository.save(User.builder()
                .email("student@university.edu")
                .password(passwordEncoder.encode("password123"))
                .name("Demo Student")
                .location("University Campus")
                .build());

        // --- Courses ---
        Course cs101 = courseRepository.save(Course.builder()
                .user(student).code("CS101")
                .name("Introduction to Computer Science")
                .instructor("Dr. Jane Smith").credits(3).color("Indigo").build());

        Course math202 = courseRepository.save(Course.builder()
                .user(student).code("MATH202")
                .name("Advanced Calculus")
                .instructor("Prof. Alan Turing").credits(4).color("Rose").build());

        Course eng105 = courseRepository.save(Course.builder()
                .user(student).code("ENG105")
                .name("Academic Writing")
                .instructor("Dr. Maya Angelou").credits(3).color("Emerald").build());

        // --- Assignments ---
        assignmentRepository.save(Assignment.builder()
                .user(student).course(cs101)
                .title("Binary Search Implementation")
                .description("Implement a recursive binary search algorithm in Python.")
                .priority("HIGH").status("TODO")
                .startDate("2026-03-01").endDate("2026-03-10").build());

        assignmentRepository.save(Assignment.builder()
                .user(student).course(math202)
                .title("Calculus Problem Set 4")
                .description("Complete problems 1-15 on integration by parts.")
                .priority("MEDIUM").status("IN_PROGRESS")
                .startDate("2026-03-02").endDate("2026-03-15").build());

        assignmentRepository.save(Assignment.builder()
                .user(student).course(eng105)
                .title("Essay Draft: AI Ethics")
                .description("Write a 500-word draft on the ethical implications of AI.")
                .priority("LOW").status("DONE")
                .startDate("2026-02-25").endDate("2026-03-05").completedDate("2026-03-05").build());

        // --- Exams ---
        examRepository.save(Exam.builder()
                .user(student).course(cs101)
                .name("Midterm Exam").date("2026-03-20").room("Hall A").build());

        examRepository.save(Exam.builder()
                .user(student).course(math202)
                .name("Final Exam").date("2026-05-15").room("Room 302").build());

        // --- Notifications ---
        notificationRepository.save(Notification.builder()
                .user(student).title("New Assignment")
                .message("A new assignment has been added to CS101.")
                .isRead(false).timestamp(LocalDateTime.now()).build());

        notificationRepository.save(Notification.builder()
                .user(student).title("Exam Reminder")
                .message("Your Midterm Exam for CS101 is in 10 days.")
                .isRead(false).timestamp(LocalDateTime.now().minusHours(1)).build());

        notificationRepository.save(Notification.builder()
                .user(student).title("Grade Posted")
                .message("Your grade for Problem Set 3 has been posted.")
                .isRead(true).timestamp(LocalDateTime.now().minusDays(1)).build());

        // --- Grades ---
        gradeRepository.save(Grade.builder().user(student).course(cs101)
                .assessmentName("Quiz 1").grade(3.8).percentage(95.0).build());
        gradeRepository.save(Grade.builder().user(student).course(cs101)
                .assessmentName("Homework 1").grade(4.0).percentage(100.0).build());
        gradeRepository.save(Grade.builder().user(student).course(math202)
                .assessmentName("Midterm").grade(3.5).percentage(88.0).build());

        // --- Activities ---
        String today = java.time.LocalDate.now().toString();
        activityRepository.save(Activity.builder().user(student).name("Breakfast").completed(true).date(today).build());
        activityRepository.save(Activity.builder().user(student).name("Workout").completed(false).date(today).build());
        activityRepository.save(Activity.builder().user(student).name("Reading").completed(true).date(today).build());
        activityRepository
                .save(Activity.builder().user(student).name("Morning Routine").completed(true).date(today).build());

        log.info("Demo data seeded successfully.");
    }
}
