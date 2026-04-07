package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Grade;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GradeRepository extends JpaRepository<Grade, Long> {
    @EntityGraph(attributePaths = "course")
    List<Grade> findByUser(User user);

    @EntityGraph(attributePaths = "course")
    List<Grade> findByUserAndCourse(User user, com.academicplanner.backend.model.Course course);
}
