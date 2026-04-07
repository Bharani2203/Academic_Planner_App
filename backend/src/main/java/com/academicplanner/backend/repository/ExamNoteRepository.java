package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Exam;
import com.academicplanner.backend.model.ExamNote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExamNoteRepository extends JpaRepository<ExamNote, Long> {
    List<ExamNote> findByExamOrderByCreatedAtDesc(Exam exam);

    void deleteByExam(Exam exam);
}
