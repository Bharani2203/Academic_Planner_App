package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Exam;
import com.academicplanner.backend.model.ExamResource;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ExamResourceRepository extends JpaRepository<ExamResource, Long> {
    List<ExamResource> findByExamOrderByCreatedAtDesc(Exam exam);

    void deleteByExam(Exam exam);
}
