package com.academicplanner.backend.controller;

import com.academicplanner.backend.model.Exam;
import com.academicplanner.backend.model.ExamNote;
import com.academicplanner.backend.model.ExamResource;
import com.academicplanner.backend.model.User;
import com.academicplanner.backend.repository.ExamNoteRepository;
import com.academicplanner.backend.repository.ExamRepository;
import com.academicplanner.backend.repository.ExamResourceRepository;
import com.academicplanner.backend.repository.UserRepository;
import com.academicplanner.backend.service.AnthropicAiService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
@Slf4j
public class AiController {

    private final UserRepository userRepository;
    private final ExamRepository examRepository;
    private final ExamNoteRepository examNoteRepository;
    private final ExamResourceRepository examResourceRepository;
    private final AnthropicAiService anthropicAiService;

    @PostMapping("/chat")
    public ResponseEntity<?> chat(@AuthenticationPrincipal UserDetails userDetails,
            @RequestBody(required = false) ChatRequest request) {
        User user = getUser(userDetails);
        if (user == null) {
            return errorResponse(HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED", "Authentication is required.");
        }

        Long examId = request != null ? request.examId() : null;
        String message = request != null ? normalizeText(request.message()) : null;

        if (examId == null) {
            return errorResponse(HttpStatus.BAD_REQUEST, "AI_INVALID_EXAM_ID", "Invalid examId.");
        }
        if (!hasText(message)) {
            return errorResponse(HttpStatus.BAD_REQUEST, "AI_INVALID_MESSAGE", "Message is required.");
        }

        Exam exam = getOwnedExam(user, examId);
        if (exam == null) {
            return errorResponse(HttpStatus.NOT_FOUND, "AI_EXAM_NOT_FOUND", "Exam not found.");
        }

        List<AnthropicAiService.ChatMessage> history = parseHistory(request.history());

        try {
            log.info("AI chat request received userId={} examId={} historyCount={} messageLength={}",
                    user.getId(),
                    exam.getId(),
                    history.size(),
                    message.length());

            String reply = anthropicAiService.generateChatReply(
                    exam,
                    getNoteSnippets(exam),
                    getResourceSnippets(exam),
                    message,
                    history);

            log.info("AI chat reply generated userId={} examId={} replyLength={}",
                    user.getId(),
                    exam.getId(),
                    reply.length());

            return ResponseEntity.ok(new ChatResponse(true, reply));
        } catch (AnthropicAiService.AiConfigurationException exception) {
            log.warn("AI chat unavailable because the server is not configured userId={} examId={} code={} message={}",
                    user.getId(),
                    exam.getId(),
                    exception.code(),
                    exception.getMessage());
            return errorResponse(exception.status(), exception.code(), exception.getMessage());
        } catch (AnthropicAiService.AiServiceException exception) {
            log.warn("AI chat request failed userId={} examId={} status={} code={} reason={}",
                    user.getId(),
                    exam.getId(),
                    exception.status().value(),
                    exception.code(),
                    exception.logMessage());
            return errorResponse(exception.status(), exception.code(), exception.getMessage());
        } catch (Exception exception) {
            log.error("Failed to generate AI chat reply userId={} examId={}", user.getId(), exam.getId(), exception);
            return errorResponse(HttpStatus.INTERNAL_SERVER_ERROR, "AI_INTERNAL_ERROR", "Could not generate AI response.");
        }
    }

    @PostMapping("/quiz")
    public ResponseEntity<?> quiz(@AuthenticationPrincipal UserDetails userDetails,
            @RequestBody(required = false) QuizRequest request) {
        User user = getUser(userDetails);
        if (user == null) {
            return errorResponse(HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED", "Authentication is required.");
        }

        Long examId = request != null ? request.examId() : null;
        if (examId == null) {
            return errorResponse(HttpStatus.BAD_REQUEST, "AI_INVALID_EXAM_ID", "Invalid examId.");
        }

        Exam exam = getOwnedExam(user, examId);
        if (exam == null) {
            return errorResponse(HttpStatus.NOT_FOUND, "AI_EXAM_NOT_FOUND", "Exam not found.");
        }

        int questionCount = request != null && request.questionCount() != null ? request.questionCount() : 5;
        String topic = request != null ? normalizeText(request.topic()) : null;

        try {
            log.info("AI quiz request received userId={} examId={} questionCount={} topicProvided={}",
                    user.getId(),
                    exam.getId(),
                    questionCount,
                    hasText(topic));

            AnthropicAiService.QuizPayload quiz = anthropicAiService.generateQuiz(
                    exam,
                    getNoteSnippets(exam),
                    getResourceSnippets(exam),
                    topic,
                    questionCount);

            log.info("AI quiz generated userId={} examId={} questionCount={}",
                    user.getId(),
                    exam.getId(),
                    quiz.questions().size());

            return ResponseEntity.ok(new QuizResponse(true, quiz.title(), quiz.questions()));
        } catch (AnthropicAiService.AiConfigurationException exception) {
            log.warn("AI quiz unavailable because the server is not configured userId={} examId={} code={} message={}",
                    user.getId(),
                    exam.getId(),
                    exception.code(),
                    exception.getMessage());
            return errorResponse(exception.status(), exception.code(), exception.getMessage());
        } catch (AnthropicAiService.AiServiceException exception) {
            log.warn("AI quiz request failed userId={} examId={} status={} code={} reason={}",
                    user.getId(),
                    exam.getId(),
                    exception.status().value(),
                    exception.code(),
                    exception.logMessage());
            return errorResponse(exception.status(), exception.code(), exception.getMessage());
        } catch (Exception exception) {
            log.error("Failed to generate AI quiz userId={} examId={}", user.getId(), exam.getId(), exception);
            return errorResponse(HttpStatus.INTERNAL_SERVER_ERROR, "AI_INTERNAL_ERROR", "Could not generate AI quiz.");
        }
    }

    @PostMapping("/performance-advice")
    public ResponseEntity<?> performanceAdvice(@AuthenticationPrincipal UserDetails userDetails,
            @RequestBody(required = false) PerformanceAdviceRequest request) {
        User user = getUser(userDetails);
        if (user == null) {
            return errorResponse(HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED", "Authentication is required.");
        }

        List<String> courses = request != null && request.courses() != null ? request.courses() : List.of();
        List<String> weakAreas = request != null && request.weakAreas() != null ? request.weakAreas() : List.of();
        List<String> scores = request != null && request.scores() != null ? request.scores() : List.of();

        try {
            String advice = anthropicAiService.generatePerformanceAdvice(courses, weakAreas, scores);
            return ResponseEntity.ok(new PerformanceAdviceResponse(true, advice, "ai"));
        } catch (AnthropicAiService.AiConfigurationException | AnthropicAiService.AiServiceException exception) {
            String fallbackAdvice = buildFallbackPerformanceAdvice(courses, weakAreas, scores);
            return ResponseEntity.ok(new PerformanceAdviceResponse(true, fallbackAdvice, "rule-engine"));
        } catch (Exception exception) {
            log.error("Failed to generate performance advice userId={}", user.getId(), exception);
            return ResponseEntity.ok(new PerformanceAdviceResponse(true, buildFallbackPerformanceAdvice(courses, weakAreas, scores), "rule-engine"));
        }
    }

    private User getUser(UserDetails userDetails) {
        if (userDetails == null || !hasText(userDetails.getUsername())) {
            return null;
        }

        return userRepository.findByEmail(userDetails.getUsername()).orElse(null);
    }

    private Exam getOwnedExam(User user, Long examId) {
        return examRepository.findById(examId)
                .filter(exam -> Objects.equals(exam.getUser().getId(), user.getId()))
                .orElse(null);
    }

    private List<String> getNoteSnippets(Exam exam) {
        return examNoteRepository.findByExamOrderByCreatedAtDesc(exam).stream()
                .map(ExamNote::getContent)
                .filter(this::hasText)
                .toList();
    }

    private List<String> getResourceSnippets(Exam exam) {
        return examResourceRepository.findByExamOrderByCreatedAtDesc(exam).stream()
                .map(this::toResourceSnippet)
                .filter(this::hasText)
                .toList();
    }

    private String toResourceSnippet(ExamResource resource) {
        String type = hasText(resource.getType()) ? resource.getType().trim() : "RESOURCE";
        String name = hasText(resource.getName()) ? resource.getName().trim() : "Unnamed resource";
        return type + ": " + name;
    }

    private List<AnthropicAiService.ChatMessage> parseHistory(List<ChatHistoryItem> history) {
        if (history == null || history.isEmpty()) {
            return List.of();
        }

        return history.stream()
                .filter(Objects::nonNull)
                .map(message -> new AnthropicAiService.ChatMessage(message.role(), normalizeText(message.content())))
                .filter(message -> hasText(message.content()))
                .toList();
    }

    private ResponseEntity<AiErrorResponse> errorResponse(HttpStatus status, String code, String message) {
        return ResponseEntity.status(status).body(new AiErrorResponse(false, code, message));
    }

    private String normalizeText(String value) {
        return hasText(value) ? value.trim() : null;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private String buildFallbackPerformanceAdvice(List<String> courses, List<String> weakAreas, List<String> scores) {
        StringBuilder builder = new StringBuilder();
        builder.append("Top priorities:\n");

        if (weakAreas == null || weakAreas.isEmpty()) {
            builder.append("1. Keep adding marks so the tracker can spot real weak areas.\n");
            builder.append("2. Review the lowest-scoring course first before starting new topics.\n");
        } else {
            for (int index = 0; index < Math.min(2, weakAreas.size()); index += 1) {
                builder.append(index + 1).append(". ").append(weakAreas.get(index)).append('\n');
            }
        }

        builder.append("\nThis week:\n");
        builder.append("- Schedule two short quiz-practice sessions for the lowest-performing course.\n");
        builder.append("- Spend one focused session reviewing mistakes from recent assessments.\n");
        if (courses != null && !courses.isEmpty()) {
            builder.append("- Use overlap between ").append(courses.get(0));
            if (courses.size() > 1) {
                builder.append(" and ").append(courses.get(Math.min(1, courses.size() - 1)));
            }
            builder.append(" to save revision time.\n");
        }

        builder.append("\nScore-improvement strategy:\n");
        builder.append("- Raise quiz consistency first because small frequent scores improve momentum quickly.\n");
        builder.append("- After each new mark, check whether the course GPA or overall score moved.\n");
        if (scores != null && !scores.isEmpty()) {
            builder.append("- Current score snapshot: ").append(scores.get(0)).append('\n');
        }

        return builder.toString().trim();
    }

    private record ChatRequest(Long examId, String message, List<ChatHistoryItem> history) {
    }

    private record QuizRequest(Long examId, String topic, Integer questionCount) {
    }

    private record PerformanceAdviceRequest(List<String> courses, List<String> weakAreas, List<String> scores) {
    }

    private record ChatHistoryItem(String role, String content) {
    }

    private record ChatResponse(boolean success, String reply) {
    }

    private record QuizResponse(boolean success, String title,
            List<AnthropicAiService.QuizQuestion> questions) {
    }

    private record PerformanceAdviceResponse(boolean success, String advice, String source) {
    }

    private record AiErrorResponse(boolean success, String code, String message) {
    }
}
