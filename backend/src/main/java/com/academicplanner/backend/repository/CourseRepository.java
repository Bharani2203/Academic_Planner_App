package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Course;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CourseRepository extends JpaRepository<Course, Long> {
    List<Course> findByUser(User user);

    Optional<Course> findByIdAndUser(Long id, User user);
}
