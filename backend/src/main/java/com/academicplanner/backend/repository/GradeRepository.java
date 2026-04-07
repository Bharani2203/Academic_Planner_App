package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Grade;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface GradeRepository extends JpaRepository<Grade, Long> {
    List<Grade> findByUser(User user);

    List<Grade> findByUserAndCourse(User user, com.academicplanner.backend.model.Course course);
}
