package com.academicplanner.backend.service;

import com.academicplanner.backend.model.*;
import com.academicplanner.backend.repository.ActivityRepository;
import com.academicplanner.backend.repository.AssessmentRepository;
import com.academicplanner.backend.repository.CourseRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PerformanceService {

    private static final DateTimeFormatter DATE_TIME_FORMATTER = DateTimeFormatter.ofPattern("MMM d, yyyy");

    private final CourseRepository courseRepository;
    private final AssessmentRepository assessmentRepository;
    private final ActivityRepository activityRepository;

    public OverviewResponse getOverview(User user) {
        List<Course> courses = courseRepository.findByUser(user);
        List<Assessment> assessments = assessmentRepository.findByUserOrderByUpdatedAtDesc(user);
        Map<Long, List<Assessment>> assessmentsByCourse = assessments.stream()
                .filter(assessment -> assessment.getCourse() != null && assessment.getCourse().getId() != null)
                .collect(Collectors.groupingBy(assessment -> assessment.getCourse().getId()));

        double attendance = computeAttendance(activityRepository.findByUser(user));

        List<CoursePerformanceItem> coursePerformanceList = courses.stream()
                .map(course -> buildCoursePerformance(course, assessmentsByCourse.getOrDefault(course.getId(), List.of()), attendance))
                .sorted(Comparator.comparingDouble(CoursePerformanceItem::overallScore).reversed())
                .toList();

        double weightedGpa = computeWeightedGpa(coursePerformanceList);
        double quizAverage = roundToOneDecimal(averagePercentByType(assessments, AssessmentType.QUIZ));
        List<SpiderChartCourse> spiderChartData = coursePerformanceList.stream()
                .filter(item -> item.assessmentCount() > 0)
                .limit(4)
                .map(this::toSpiderChartCourse)
                .toList();

        return new OverviewResponse(
                roundToTwoDecimals(weightedGpa),
                courses.size(),
                quizAverage,
                spiderChartData,
                coursePerformanceList,
                buildInsights(coursePerformanceList, assessments.isEmpty()));
    }

    public CoursePerformanceDetailResponse getCourseDetail(User user, Long courseId) {
        Course course = courseRepository.findByIdAndUser(courseId, user)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found."));

        List<Assessment> assessments = assessmentRepository.findByUserAndCourseOrderByUpdatedAtDesc(user, course);
        double attendance = computeAttendance(activityRepository.findByUser(user));
        CoursePerformanceItem summary = buildCoursePerformance(course, assessments, attendance);

        List<AssessmentItem> items = assessments.stream()
                .map(this::toAssessmentItem)
                .toList();

        return new CoursePerformanceDetailResponse(
                summary,
                items,
                summary.spiderMetrics());
    }

    public AssessmentMutationResponse saveAssessment(User user, AssessmentMutationRequest request) {
        if (request.courseId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "courseId is required.");
        }

        Course course = courseRepository.findByIdAndUser(request.courseId(), user)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Course not found."));

        Assessment assessment = request.id() != null
                ? assessmentRepository.findByIdAndUser(request.id(), user)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Assessment not found."))
                : new Assessment();

        double maxScore = normalizePositiveNumber(request.maxScore(), "maxScore");
        double scoreObtained = normalizeScore(request.scoreObtained(), maxScore);
        double weight = normalizePositiveNumber(request.weight(), "weight");
        String name = normalizeRequiredText(request.name(), "name");

        assessment.setUser(user);
        assessment.setCourse(course);
        assessment.setType(request.type() == null ? inferAssessmentType(name) : request.type());
        assessment.setName(name);
        assessment.setScoreObtained(scoreObtained);
        assessment.setMaxScore(maxScore);
        assessment.setWeight(weight);

        Assessment saved = assessmentRepository.save(assessment);

        return new AssessmentMutationResponse(
                toAssessmentItem(saved),
                getCourseDetail(user, course.getId()),
                getOverview(user));
    }

    private CoursePerformanceItem buildCoursePerformance(Course course, List<Assessment> assessments, double attendance) {
        double examAvg = weightedAverageByType(assessments, AssessmentType.EXAM);
        double quizAvg = weightedAverageByType(assessments, AssessmentType.QUIZ);
        double assignmentAvg = weightedAverageByType(assessments, AssessmentType.ASSIGNMENT);
        double overallScore = computeOverallScore(assessments, examAvg, quizAvg, assignmentAvg);
        double gpa = percentageToGpa(overallScore);
        String gradeLetter = percentageToGrade(overallScore);
        CourseSpiderMetrics spiderMetrics = new CourseSpiderMetrics(
                roundToOneDecimal(examAvg),
                roundToOneDecimal(quizAvg),
                roundToOneDecimal(gpa * 25.0),
                roundToOneDecimal(attendance),
                roundToOneDecimal(overallScore));

        return new CoursePerformanceItem(
                course.getId(),
                fallback(course.getCode(), "COURSE"),
                fallback(course.getName(), "Untitled Course"),
                normalizeColorHex(course.getColor()),
                course.getCredits() != null ? course.getCredits() : 0,
                roundToOneDecimal(examAvg),
                roundToOneDecimal(quizAvg),
                roundToOneDecimal(attendance),
                roundToOneDecimal(overallScore),
                roundToTwoDecimals(gpa),
                gradeLetter,
                assessments.size(),
                spiderMetrics);
    }

    private SpiderChartCourse toSpiderChartCourse(CoursePerformanceItem item) {
        return new SpiderChartCourse(
                item.courseId(),
                item.courseCode(),
                item.courseTitle(),
                item.colorHex(),
                item.spiderMetrics());
    }

    private List<PerformanceInsight> buildInsights(List<CoursePerformanceItem> courses, boolean noAssessments) {
        List<PerformanceInsight> insights = new ArrayList<>();

        if (noAssessments) {
            insights.add(new PerformanceInsight(
                    "NO SCORES YET",
                    "Add your first assessment to unlock GPA, trend tracking, and improvement advice.",
                    "warning"));
            return insights;
        }

        for (CoursePerformanceItem item : courses) {
            if (item.assessmentCount() == 0) {
                insights.add(new PerformanceInsight(
                        "NO SCORES YET",
                        item.courseTitle() + " has no recorded assessments yet, so its performance score is still empty.",
                        "warning"));
                continue;
            }

            if (item.quizAvg() < 40.0) {
                insights.add(new PerformanceInsight(
                        "LOW QUIZ AVERAGE",
                        item.courseTitle() + " quiz performance is below 40%. More quick practice sessions could raise confidence fast.",
                        "warning"));
            }

            if (item.examAvg() == 0.0) {
                insights.add(new PerformanceInsight(
                        "LOW EXAM SCORE",
                        item.courseTitle() + " has no exam score yet. Adding an exam mark will improve the accuracy of the tracker.",
                        "warning"));
            }

            if (item.overallScore() > 70.0) {
                insights.add(new PerformanceInsight(
                        "STRONG PERFORMANCE",
                        item.courseTitle() + " is currently above 70%, which is a solid performance band to maintain.",
                        "success"));
            }
        }

        if (insights.isEmpty()) {
            insights.add(new PerformanceInsight(
                    "KEEP BUILDING DATA",
                    "Your marks are balanced so far. Add more assessments to unlock sharper recommendations.",
                    "success"));
        }

        return insights.stream().limit(6).toList();
    }

    private double computeAttendance(List<Activity> activities) {
        if (activities == null || activities.isEmpty()) {
            return 78.0;
        }

        long completedCount = activities.stream().filter(activity -> Boolean.TRUE.equals(activity.getCompleted())).count();
        return roundToOneDecimal((completedCount * 100.0) / activities.size());
    }

    private double computeWeightedGpa(List<CoursePerformanceItem> items) {
        double totalCredits = 0.0;
        double weightedScore = 0.0;

        for (CoursePerformanceItem item : items) {
            double credits = item.credits() > 0 ? item.credits() : 1.0;
            if (item.assessmentCount() == 0) {
                continue;
            }
            totalCredits += credits;
            weightedScore += item.gpa() * credits;
        }

        if (totalCredits == 0.0) {
            return 0.0;
        }

        return weightedScore / totalCredits;
    }

    private double computeOverallScore(List<Assessment> assessments, double examAvg, double quizAvg, double assignmentAvg) {
        double examWeight = sumWeightByType(assessments, AssessmentType.EXAM);
        double quizWeight = sumWeightByType(assessments, AssessmentType.QUIZ);
        double assignmentWeight = sumWeightByType(assessments, AssessmentType.ASSIGNMENT);
        double totalWeight = examWeight + quizWeight + assignmentWeight;

        if (totalWeight <= 0.0) {
            return 0.0;
        }

        return ((examWeight / totalWeight) * examAvg)
                + ((quizWeight / totalWeight) * quizAvg)
                + ((assignmentWeight / totalWeight) * assignmentAvg);
    }

    private double weightedAverageByType(List<Assessment> assessments, AssessmentType type) {
        double weightedScore = 0.0;
        double totalWeight = 0.0;

        for (Assessment assessment : assessments) {
            if (assessment.getType() != type) {
                continue;
            }

            double percentage = toPercentage(assessment);
            double weight = safeValue(assessment.getWeight());

            weightedScore += percentage * weight;
            totalWeight += weight;
        }

        if (totalWeight <= 0.0) {
            return 0.0;
        }

        return weightedScore / totalWeight;
    }

    private double averagePercentByType(List<Assessment> assessments, AssessmentType type) {
        return assessments.stream()
                .filter(assessment -> assessment.getType() == type)
                .mapToDouble(this::toPercentage)
                .average()
                .orElse(0.0);
    }

    private double sumWeightByType(List<Assessment> assessments, AssessmentType type) {
        return assessments.stream()
                .filter(assessment -> assessment.getType() == type)
                .mapToDouble(assessment -> safeValue(assessment.getWeight()))
                .sum();
    }

    private double toPercentage(Assessment assessment) {
        double maxScore = safeValue(assessment.getMaxScore());
        if (maxScore <= 0.0) {
            return 0.0;
        }

        return roundToOneDecimal((safeValue(assessment.getScoreObtained()) * 100.0) / maxScore);
    }

    private double percentageToGpa(double percentage) {
        if (percentage >= 90.0) return 4.0;
        if (percentage >= 85.0) return 3.7;
        if (percentage >= 80.0) return 3.3;
        if (percentage >= 75.0) return 3.0;
        if (percentage >= 70.0) return 2.7;
        if (percentage >= 65.0) return 2.3;
        if (percentage >= 60.0) return 2.0;
        if (percentage >= 55.0) return 1.7;
        if (percentage >= 50.0) return 1.0;
        return 0.0;
    }

    private String percentageToGrade(double percentage) {
        if (percentage >= 90.0) return "A";
        if (percentage >= 85.0) return "A-";
        if (percentage >= 80.0) return "B+";
        if (percentage >= 75.0) return "B";
        if (percentage >= 70.0) return "B-";
        if (percentage >= 65.0) return "C+";
        if (percentage >= 60.0) return "C";
        if (percentage >= 50.0) return "D";
        return "F";
    }

    private AssessmentItem toAssessmentItem(Assessment assessment) {
        double percentage = toPercentage(assessment);
        return new AssessmentItem(
                assessment.getId(),
                assessment.getCourse().getId(),
                assessment.getType(),
                assessment.getName(),
                roundToOneDecimal(assessment.getScoreObtained()),
                roundToOneDecimal(assessment.getMaxScore()),
                roundToOneDecimal(assessment.getWeight()),
                roundToOneDecimal(percentage),
                percentageToGrade(percentage),
                roundToTwoDecimals(percentageToGpa(percentage)),
                assessment.getUpdatedAt() != null ? assessment.getUpdatedAt().format(DATE_TIME_FORMATTER) : null);
    }

    private double normalizePositiveNumber(Double value, String fieldName) {
        if (value == null || value <= 0.0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldName + " must be greater than 0.");
        }
        return value;
    }

    private double normalizeScore(Double score, double maxScore) {
        if (score == null || score < 0.0 || score > maxScore) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scoreObtained must be between 0 and maxScore.");
        }
        return score;
    }

    private String normalizeRequiredText(String value, String fieldName) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, fieldName + " is required.");
        }
        return value.trim();
    }

    private AssessmentType inferAssessmentType(String name) {
        String normalized = name.toLowerCase(Locale.ROOT);
        if (normalized.contains("quiz")) {
            return AssessmentType.QUIZ;
        }
        if (normalized.contains("assignment") || normalized.contains("homework") || normalized.contains("project")) {
            return AssessmentType.ASSIGNMENT;
        }
        return AssessmentType.EXAM;
    }

    private String fallback(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private String normalizeColorHex(String value) {
        String normalized = fallback(value, "#4f46e5");
        if (normalized.startsWith("#")) {
            return normalized;
        }

        return switch (normalized.toLowerCase(Locale.ROOT)) {
            case "indigo" -> "#4f46e5";
            case "blue" -> "#2563eb";
            case "emerald", "green" -> "#059669";
            case "rose", "red" -> "#e11d48";
            case "amber", "yellow" -> "#d97706";
            case "violet", "purple" -> "#7c3aed";
            case "sky", "cyan" -> "#0284c7";
            default -> "#4f46e5";
        };
    }

    private double safeValue(Double value) {
        return value == null ? 0.0 : value;
    }

    private double roundToOneDecimal(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private double roundToTwoDecimals(double value) {
        return Math.round(value * 100.0) / 100.0;
    }

    public record OverviewResponse(
            double currentGpa,
            int totalCourses,
            double quizAverage,
            List<SpiderChartCourse> spiderChartData,
            List<CoursePerformanceItem> coursePerformanceList,
            List<PerformanceInsight> insights) {
    }

    public record SpiderChartCourse(
            Long courseId,
            String courseCode,
            String courseTitle,
            String colorHex,
            CourseSpiderMetrics metrics) {
    }

    public record CourseSpiderMetrics(
            double examScore,
            double quizScore,
            double gpa,
            double attendance,
            double overall) {
    }

    public record CoursePerformanceItem(
            Long courseId,
            String courseCode,
            String courseTitle,
            String colorHex,
            int credits,
            double examAvg,
            double quizAvg,
            double attendance,
            double overallScore,
            double gpa,
            String grade,
            int assessmentCount,
            CourseSpiderMetrics spiderMetrics) {
    }

    public record PerformanceInsight(
            String title,
            String message,
            String type) {
    }

    public record CoursePerformanceDetailResponse(
            CoursePerformanceItem summary,
            List<AssessmentItem> assessments,
            CourseSpiderMetrics spiderMetrics) {
    }

    public record AssessmentItem(
            Long id,
            Long courseId,
            AssessmentType type,
            String name,
            double scoreObtained,
            double maxScore,
            double weight,
            double percentage,
            String grade,
            double gpa,
            String updatedAt) {
    }

    public record AssessmentMutationRequest(
            Long id,
            Long courseId,
            AssessmentType type,
            String name,
            Double scoreObtained,
            Double maxScore,
            Double weight) {
    }

    public record AssessmentMutationResponse(
            AssessmentItem assessment,
            CoursePerformanceDetailResponse course,
            OverviewResponse overview) {
    }
}
