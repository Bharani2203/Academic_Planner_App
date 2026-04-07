package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Exam;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ExamRepository extends JpaRepository<Exam, Long> {
    @EntityGraph(attributePaths = { "course", "user" })
    List<Exam> findByUser(User user);

    @EntityGraph(attributePaths = { "course", "user" })
    List<Exam> findByUserAndCourse(User user, com.academicplanner.backend.model.Course course);

    @EntityGraph(attributePaths = { "course", "user" })
    Optional<Exam> findByIdAndUser(Long id, User user);
}
