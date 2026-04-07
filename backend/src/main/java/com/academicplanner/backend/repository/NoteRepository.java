package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Note;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface NoteRepository extends JpaRepository<Note, Long> {
    List<Note> findByUserAndDate(User user, String date);
    Optional<Note> findFirstByUserAndDate(User user, String date);
    List<Note> findByUserOrderByDateDesc(User user);
}
