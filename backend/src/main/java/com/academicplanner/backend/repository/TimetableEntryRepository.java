package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.TimetableEntry;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TimetableEntryRepository extends JpaRepository<TimetableEntry, Long> {
    List<TimetableEntry> findByUserOrderByDateAscTimeSlotAsc(User user);

    Optional<TimetableEntry> findByIdAndUser(Long id, User user);

    void deleteByUser(User user);
}
