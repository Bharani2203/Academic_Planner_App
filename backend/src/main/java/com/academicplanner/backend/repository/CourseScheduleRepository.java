package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Course;
import com.academicplanner.backend.model.CourseSchedule;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CourseScheduleRepository extends JpaRepository<CourseSchedule, Long> {
    @EntityGraph(attributePaths = "course")
    List<CourseSchedule> findByCourse(Course course);

    @EntityGraph(attributePaths = "course")
    @Query("SELECT cs FROM CourseSchedule cs JOIN cs.course c WHERE c.user.id = :userId")
    List<CourseSchedule> findAllByUserId(@Param("userId") Long userId);

    @EntityGraph(attributePaths = "course")
    @Query("SELECT cs FROM CourseSchedule cs JOIN cs.course c WHERE cs.id = :id AND c.user.id = :userId")
    Optional<CourseSchedule> findByIdAndUserId(@Param("id") Long id, @Param("userId") Long userId);
}
