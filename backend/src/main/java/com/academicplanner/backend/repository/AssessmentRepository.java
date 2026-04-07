package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Assessment;
import com.academicplanner.backend.model.AssessmentType;
import com.academicplanner.backend.model.Course;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AssessmentRepository extends JpaRepository<Assessment, Long> {
    List<Assessment> findByUserOrderByUpdatedAtDesc(User user);

    List<Assessment> findByUserAndCourseOrderByUpdatedAtDesc(User user, Course course);

    Optional<Assessment> findByIdAndUser(Long id, User user);

    boolean existsByUserAndCourseAndNameIgnoreCaseAndType(User user, Course course, String name, AssessmentType type);
}
