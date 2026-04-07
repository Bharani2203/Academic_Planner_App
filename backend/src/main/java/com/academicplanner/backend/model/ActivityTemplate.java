package com.academicplanner.backend.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "activity_templates")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ActivityTemplate {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    private String name;

    @Column(name = "start_date", nullable = false)
    private String startDate;

    @Column(name = "repeat_days_mask", nullable = false)
    private Integer repeatDaysMask;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;
}

