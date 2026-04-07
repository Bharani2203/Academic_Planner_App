package com.academicplanner.backend.model;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "timetable_entries")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TimetableEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "subject_name", nullable = false)
    private String subjectName;

    @Column(nullable = false)
    private String date;

    @Column(name = "day_label")
    private String dayLabel;

    @Column(name = "time_slot", nullable = false)
    private String timeSlot;

    private String time;
    private String duration;
    @Column(name = "start_time")
    private String startTime;
    @Column(name = "end_time")
    private String endTime;
    @Column(name = "repeat_type")
    private String repeatType;
    @Column(name = "repeat_day")
    private String repeatDay;
    private String venue;
    private String module;

    @Column(nullable = false)
    private String source;
}
