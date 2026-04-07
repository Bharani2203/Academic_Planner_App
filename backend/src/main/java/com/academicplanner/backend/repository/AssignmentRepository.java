package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Assignment;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AssignmentRepository extends JpaRepository<Assignment, Long> {
    List<Assignment> findByUser(User user);

    List<Assignment> findByUserAndIsArchivedFalse(User user);

    List<Assignment> findByUserAndCourse(User user, com.academicplanner.backend.model.Course course);

    Optional<Assignment> findByIdAndUser(Long id, User user);

    @Modifying
    @Transactional
    @Query("""
            update Assignment a
               set a.isArchived = true
             where a.isArchived = false
               and upper(trim(a.status)) in :completedStatuses
               and a.endDate is not null
               and a.endDate < :today
            """)
    int archiveCompletedAssignmentsBefore(@Param("today") String today,
            @Param("completedStatuses") Collection<String> completedStatuses);

    @Modifying
    @Transactional
    @Query("""
            update Assignment a
               set a.completedDate = :today
             where a.completedDate is null
               and upper(trim(a.status)) in :completedStatuses
            """)
    int backfillCompletedDateForCompletedAssignments(@Param("today") String today,
            @Param("completedStatuses") Collection<String> completedStatuses);
}
