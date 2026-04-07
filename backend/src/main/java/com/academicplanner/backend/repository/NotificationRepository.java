package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.Notification;
import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface NotificationRepository extends JpaRepository<Notification, Long> {
    List<Notification> findByUserOrderByTimestampDesc(User user);

    Optional<Notification> findByIdAndUser(Long id, User user);
}
