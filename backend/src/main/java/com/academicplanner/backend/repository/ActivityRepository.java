package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Activity;
import com.academicplanner.backend.model.ActivityTemplate;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ActivityRepository extends JpaRepository<Activity, Long> {
    List<Activity> findByUser(User user);

    List<Activity> findByUserAndDate(User user, String date);

    Optional<Activity> findByUserAndTemplateAndDate(User user, ActivityTemplate template, String date);

    Optional<Activity> findByIdAndUser(Long id, User user);
}
