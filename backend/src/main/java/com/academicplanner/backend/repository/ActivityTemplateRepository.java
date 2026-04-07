package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.ActivityTemplate;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ActivityTemplateRepository extends JpaRepository<ActivityTemplate, Long> {
    List<ActivityTemplate> findByUserAndIsActiveTrue(User user);
}

