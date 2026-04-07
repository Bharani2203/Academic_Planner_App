package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Exam;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExamRepository extends JpaRepository<Exam, Long> {
    List<Exam> findByUser(User user);

    List<Exam> findByUserAndCourse(User user, com.academicplanner.backend.model.Course course);
}
