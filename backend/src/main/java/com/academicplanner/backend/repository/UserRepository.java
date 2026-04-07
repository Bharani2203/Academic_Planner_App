package com.academicplanner.backend.repository;

import com.academicplanner.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);

    Optional<User> findBySupabaseAuthUserId(String supabaseAuthUserId);

    boolean existsByEmail(String email);
}
