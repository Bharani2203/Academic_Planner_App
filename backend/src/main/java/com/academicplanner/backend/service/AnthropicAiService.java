package com.academicplanner.backend.service;

import com.academicplanner.backend.model.Course;
import com.academicplanner.backend.model.Exam;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
@Slf4j
public class AnthropicAiService {

    public static final String AI_NOT_CONFIGURED_MESSAGE = "AI assistant is not configured on the server.";
    public static final String AI_PROVIDER_UNAVAILABLE_MESSAGE = "AI service is temporarily unavailable. Please try again later.";

    private final ObjectMapper objectMapper;

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.api.url:https://generativelanguage.googleapis.com/v1beta}")
    private String apiUrl;

    @Value("${gemini.api.model:gemini-2.5-flash}")
    private String model;

    @Value("${gemini.api.fallback-models:}")
    private String fallbackModels;

    @Value("${gemini.api.max-output-tokens:1024}")
    private int maxOutputTokens;

    @Value("${gemini.api.connect-timeout-seconds:15}")
    private long connectTimeoutSeconds;

    @Value("${gemini.api.read-timeout-seconds:60}")
    private long readTimeoutSeconds;

    @Value("${gemini.fail-fast-on-missing-key:false}")
    private boolean failFastOnMissingKey;

    private HttpClient httpClient;

    @PostConstruct
    void initialize() {
        httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(Math.max(connectTimeoutSeconds, 1)))
                .build();

        validateConfiguration();
    }

    void validateConfiguration() {
        String normalizedKey = getNormalizedApiKey();
        if (!hasText(normalizedKey)) {
            String message = "Missing Gemini API configuration. Set 'gemini.api.key' or the 'GEMINI_API_KEY' environment variable before starting the backend.";
            if (failFastOnMissingKey) {
                throw new IllegalStateException(message);
            }
            log.warn("{} AI endpoints will stay unavailable until the key is configured.", message);
            return;
        }

        if (!normalizedKey.startsWith("AIza")) {
            log.warn("Gemini API key is present but does not look like a standard Gemini API key format. Check the configured workspace key.");
        }

        String normalizedApiUrl = getNormalizedApiUrl();
        if (!hasText(normalizedApiUrl)) {
            String message = "Gemini API URL is blank. Set 'gemini.api.url' or the 'GEMINI_API_URL' environment variable.";
            if (failFastOnMissingKey) {
                throw new IllegalStateException(message);
            }
            log.warn("{} AI endpoints will stay unavailable until the provider URL is configured.", message);
            return;
        }

        try {
            URI.create(normalizedApiUrl);
        } catch (IllegalArgumentException exception) {
            String message = "Gemini API URL is invalid. Check 'gemini.api.url' or the 'GEMINI_API_URL' environment variable.";
            if (failFastOnMissingKey) {
                throw new IllegalStateException(message, exception);
            }
            log.warn("{} Current value: {}", message, normalizedApiUrl);
        }

        if (!hasText(getNormalizedModel())) {
            String message = "Gemini model is blank. Set 'gemini.api.model' or the 'GEMINI_API_MODEL' environment variable.";
            if (failFastOnMissingKey) {
                throw new IllegalStateException(message);
            }
            log.warn("{} AI endpoints will stay unavailable until the model is configured.", message);
        }
    }

    public String generateChatReply(Exam exam,
            List<String> noteSnippets,
            List<String> resourceSnippets,
            String message,
            List<ChatMessage> history) {
        String systemPrompt = """
                You are the AI study assistant inside the Academic Planner App.
                Help the student prepare for one specific exam.
                Keep the answer practical, encouraging, and concise.
                Prefer clear steps, short plans, summaries, memory tricks, and likely revision priorities.
                If the student asks something that depends on missing course content, say what assumption you are making.
                Do not mention API providers, secrets, or backend details.

                Exam context:
                %s
                """.formatted(buildExamContext(exam, noteSnippets, resourceSnippets));

        List<ChatMessage> messages = new ArrayList<>(sanitizeHistory(history));
        messages.add(new ChatMessage("user", message));

        return invokeGemini(systemPrompt, messages, Math.min(maxOutputTokens, 900), 0.4, null, null);
    }

    public QuizPayload generateQuiz(Exam exam,
            List<String> noteSnippets,
            List<String> resourceSnippets,
            String topic,
            int requestedQuestionCount) {
        int questionCount = Math.max(3, Math.min(8, requestedQuestionCount));
        String scopedTopic = hasText(topic) ? topic.trim() : "Create a balanced revision quiz for the full exam scope.";

        String systemPrompt = """
                You are generating a revision quiz for a student inside the Academic Planner App.
                Return only JSON that matches the requested schema exactly.
                Generate exactly %d multiple-choice questions.
                Keep questions focused on likely exam material.
                Every question must have exactly 4 options.
                correctAnswerIndex must be a number from 0 to 3.
                Keep explanations short and useful.

                Exam context:
                %s
                """.formatted(questionCount, buildExamContext(exam, noteSnippets, resourceSnippets));

        String userPrompt = """
                Focus topic:
                %s

                Build a quiz that helps the student practise likely exam material.
                """.formatted(scopedTopic);

        List<ChatMessage> quizMessages = List.of(new ChatMessage("user", userPrompt));
        int quizMaxTokens = Math.max(900, Math.min(maxOutputTokens, 1600));

        try {
            String rawResponse = invokeGemini(
                    systemPrompt,
                    quizMessages,
                    quizMaxTokens,
                    0.2,
                    "application/json",
                    buildQuizResponseSchema(questionCount));

            return parseQuizPayload(rawResponse, exam);
        } catch (AiServiceException exception) {
            log.warn("Structured AI quiz generation failed. Retrying without response schema. code={} reason={}",
                    exception.code(),
                    exception.logMessage());

            String fallbackSystemPrompt = """
                    You are generating a revision quiz for a student inside the Academic Planner App.
                    Return only a valid JSON object.
                    Generate exactly %d multiple-choice questions.
                    Keep questions focused on likely exam material.
                    Every question must have exactly 4 options.
                    correctAnswerIndex must be a number from 0 to 3.
                    Keep explanations short and useful.

                    JSON format:
                    {
                      "title": "Short quiz title",
                      "questions": [
                        {
                          "question": "Question text",
                          "options": ["Option A", "Option B", "Option C", "Option D"],
                          "correctAnswerIndex": 0,
                          "explanation": "Short explanation"
                        }
                      ]
                    }

                    Exam context:
                    %s
                    """.formatted(questionCount, buildExamContext(exam, noteSnippets, resourceSnippets));

            try {
                String fallbackResponse = invokeGemini(
                        fallbackSystemPrompt,
                        quizMessages,
                        quizMaxTokens,
                        0.2,
                        null,
                        null);

                return parseQuizPayload(fallbackResponse, exam);
            } catch (AiServiceException fallbackException) {
                log.warn("Plain-text AI quiz generation failed. Returning local fallback quiz. code={} reason={}",
                        fallbackException.code(),
                        fallbackException.logMessage());
                return buildLocalFallbackQuiz(exam, scopedTopic, questionCount);
            }
        }
    }

    public String generatePerformanceAdvice(
            List<String> courseSummaries,
            List<String> weakAreas,
            List<String> scoreSummaries) {
        String systemPrompt = """
                You are an academic performance coach inside the Academic Planner App.
                Generate a practical, personalized improvement plan for the student.
                Keep the answer concise, structured, and encouraging.
                Focus on what to improve first, what to practice this week, and how to raise scores efficiently.
                Mention overlaps between courses if that can save time.
                Do not mention APIs, providers, or backend details.
                """;

        String userPrompt = """
                Course summaries:
                %s

                Weak areas:
                %s

                Score summary:
                %s

                Build a short action plan with:
                1. Top priorities
                2. What to do this week
                3. A realistic score-improvement strategy
                """.formatted(
                joinBullets(courseSummaries),
                joinBullets(weakAreas),
                joinBullets(scoreSummaries));

        return invokeGemini(
                systemPrompt,
                List.of(new ChatMessage("user", userPrompt)),
                Math.min(maxOutputTokens, 900),
                0.35,
                null,
                null);
    }

    private String invokeGemini(String systemPrompt,
            List<ChatMessage> messages,
            int responseMaxTokens,
            double temperature,
            String responseMimeType,
            JsonNode responseSchema) {
        ensureConfigured();

        UpstreamError lastError = null;

        for (String candidateModel : buildCandidateModels()) {
            try {
                HttpResponse<String> response = httpClient.send(
                        buildRequest(systemPrompt, messages, responseMaxTokens, temperature, responseMimeType, responseSchema, candidateModel),
                        HttpResponse.BodyHandlers.ofString());

                if (response.statusCode() >= 400) {
                    lastError = extractRemoteError(
                            response.statusCode(),
                            response.body(),
                            candidateModel,
                            response.headers().firstValue("x-request-id").orElse(""));
                    log.warn("Gemini request failed with status {} type={} model={} requestId={} message={}",
                            lastError.statusCode(),
                            lastError.type(),
                            candidateModel,
                            lastError.requestId(),
                            lastError.message());

                    if (shouldTryFallbackModel(lastError)) {
                        log.info("Retrying Gemini request with fallback model after upstream error on {}", candidateModel);
                        continue;
                    }

                    throw toRemoteException(lastError);
                }

                JsonNode root = objectMapper.readTree(response.body());
                String textContent = extractTextContent(root);
                if (!hasText(textContent)) {
                    String blockReason = root.path("promptFeedback").path("blockReason").asText("").trim();
                    if (hasText(blockReason)) {
                        throw AiServiceException.badProviderResponse("Gemini blocked the prompt: " + blockReason);
                    }
                    throw AiServiceException.badProviderResponse("Gemini returned an empty response.");
                }
                return textContent.trim();
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                throw AiServiceException.providerUnavailable("AI request was interrupted.");
            } catch (IOException exception) {
                log.error("Failed to communicate with Gemini", exception);
                throw AiServiceException.providerUnavailable("Failed to communicate with Gemini.");
            }
        }

        if (lastError != null) {
            throw toRemoteException(lastError);
        }

        throw AiServiceException.providerUnavailable("No AI provider response was received.");
    }

    private QuizPayload parseQuizPayload(String rawResponse, Exam exam) {
        try {
            String jsonBody = extractJsonBody(rawResponse);
            JsonNode root = objectMapper.readTree(jsonBody);
            JsonNode questionsNode = root.path("questions");

            if (!questionsNode.isArray() || questionsNode.isEmpty()) {
                throw AiServiceException.badProviderResponse("AI quiz payload did not contain any questions.");
            }

            List<QuizQuestion> questions = new ArrayList<>();
            for (JsonNode questionNode : questionsNode) {
                String question = questionNode.path("question").asText("").trim();
                JsonNode optionsNode = questionNode.path("options");
                int correctAnswerIndex = questionNode.path("correctAnswerIndex").asInt(-1);
                String explanation = questionNode.path("explanation").asText("").trim();

                if (!hasText(question) || !optionsNode.isArray()) {
                    continue;
                }

                List<String> options = new ArrayList<>();
                for (JsonNode optionNode : optionsNode) {
                    String option = optionNode.isObject()
                            ? optionNode.path("text").asText("").trim()
                            : optionNode.asText("").trim();
                    if (hasText(option)) {
                        options.add(option);
                    }
                }

                if (correctAnswerIndex < 0 || correctAnswerIndex >= options.size()) {
                    String answerText = questionNode.path("correctAnswer").asText("").trim();
                    correctAnswerIndex = normalizeAnswerIndex(correctAnswerIndex, answerText, options);
                }

                if (options.size() < 2 || correctAnswerIndex < 0 || correctAnswerIndex >= options.size()) {
                    continue;
                }

                if (!hasText(explanation)) {
                    explanation = "Review the concept and compare the options carefully.";
                }

                questions.add(new QuizQuestion(question, options, correctAnswerIndex, explanation));
            }

            if (questions.isEmpty()) {
                throw AiServiceException.badProviderResponse("AI quiz payload questions were invalid.");
            }

            String title = root.path("title").asText("").trim();
            if (!hasText(title)) {
                title = exam.getName() + " Practice Quiz";
            }

            return new QuizPayload(title, questions);
        } catch (IOException exception) {
            log.error("Failed to parse quiz payload from Gemini", exception);
            throw AiServiceException.badProviderResponse("Failed to parse AI quiz payload.");
        }
    }

    private int normalizeAnswerIndex(int rawIndex, String answerText, List<String> options) {
        if (options == null || options.isEmpty()) {
            return -1;
        }

        if (rawIndex >= 0 && rawIndex < options.size()) {
            return rawIndex;
        }

        if (rawIndex > 0 && rawIndex <= options.size()) {
            return rawIndex - 1;
        }

        if (hasText(answerText)) {
            String normalizedAnswer = answerText.trim();
            if (normalizedAnswer.length() == 1) {
                char optionLetter = Character.toUpperCase(normalizedAnswer.charAt(0));
                if (optionLetter >= 'A') {
                    int letterIndex = optionLetter - 'A';
                    if (letterIndex >= 0 && letterIndex < options.size()) {
                        return letterIndex;
                    }
                }
            }

            for (int index = 0; index < options.size(); index++) {
                if (normalizedAnswer.equalsIgnoreCase(options.get(index))) {
                    return index;
                }
            }
        }

        return -1;
    }

    private QuizPayload buildLocalFallbackQuiz(Exam exam, String scopedTopic, int questionCount) {
        String courseName = exam.getCourse() != null ? fallback(exam.getCourse().getName(), "this course") : "this course";
        String courseCode = exam.getCourse() != null ? fallback(exam.getCourse().getCode(), "COURSE") : "COURSE";
        String examName = fallback(exam.getName(), "Exam");
        String examDate = fallback(exam.getDate(), "Unknown date");
        String room = fallback(exam.getRoom(), "TBA");
        String focusTopic = hasText(scopedTopic) ? scopedTopic : "the full exam scope";

        List<QuizQuestion> templateQuestions = List.of(
                new QuizQuestion(
                        "What should be your first revision priority for " + courseCode + " " + examName + "?",
                        List.of(
                                "Start with the highest-yield core concepts and definitions",
                                "Memorize only room details and skip content review",
                                "Avoid practice questions until after the exam",
                                "Study random topics without a plan"),
                        0,
                        "A strong first step is revising the most important concepts, definitions, and recurring themes before moving into practice."),
                new QuizQuestion(
                        "The current quiz is mainly focused on which topic?",
                        List.of(
                                focusTopic,
                                "Campus parking rules",
                                "Sports club registration",
                                "Dormitory maintenance"),
                        0,
                        "This quiz was generated for the selected focus topic so your revision stays tied to likely exam material."),
                new QuizQuestion(
                        "Which revision method is usually best before a course exam like " + courseName + "?",
                        List.of(
                                "Active recall with short self-testing sessions",
                                "Only rereading headings without checking understanding",
                                "Skipping weak topics completely",
                                "Studying without any examples or notes"),
                        0,
                        "Active recall helps you check understanding quickly and exposes weak areas before the exam."),
                new QuizQuestion(
                        "According to the exam details, when is " + examName + " scheduled?",
                        List.of(
                                examDate,
                                room,
                                courseCode,
                                "No date is available"),
                        0,
                        "This reinforces the exam schedule while keeping the fallback quiz tied to the selected exam."),
                new QuizQuestion(
                        "What is the best use of a quick AI practice quiz before the exam?",
                        List.of(
                                "To identify weak areas and guide the next revision block",
                                "To replace all study notes and revision entirely",
                                "To avoid reviewing explanations after mistakes",
                                "To focus only on trivia unrelated to the exam"),
                        0,
                        "Practice quizzes are most useful when they help you spot gaps and decide what to revise next.")
        );

        return new QuizPayload(
                courseCode + " " + examName + " Practice Quiz",
                new ArrayList<>(templateQuestions.subList(0, Math.min(questionCount, templateQuestions.size()))));
    }

    private ObjectNode buildQuizResponseSchema(int questionCount) {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("type", "object");
        root.putArray("propertyOrdering")
                .add("title")
                .add("questions");
        root.putArray("required")
                .add("title")
                .add("questions");

        ObjectNode propertiesNode = root.putObject("properties");
        propertiesNode.putObject("title").put("type", "string");

        ObjectNode questionsNode = propertiesNode.putObject("questions");
        questionsNode.put("type", "array");
        questionsNode.put("minItems", questionCount);
        questionsNode.put("maxItems", questionCount);

        ObjectNode questionItemNode = questionsNode.putObject("items");
        questionItemNode.put("type", "object");
        questionItemNode.putArray("propertyOrdering")
                .add("question")
                .add("options")
                .add("correctAnswerIndex")
                .add("explanation");
        questionItemNode.putArray("required")
                .add("question")
                .add("options")
                .add("correctAnswerIndex")
                .add("explanation");

        ObjectNode questionPropertiesNode = questionItemNode.putObject("properties");
        questionPropertiesNode.putObject("question").put("type", "string");
        questionPropertiesNode.putObject("explanation").put("type", "string");

        ObjectNode optionsNode = questionPropertiesNode.putObject("options");
        optionsNode.put("type", "array");
        optionsNode.put("minItems", 4);
        optionsNode.put("maxItems", 4);
        optionsNode.putObject("items").put("type", "string");

        ObjectNode answerIndexNode = questionPropertiesNode.putObject("correctAnswerIndex");
        answerIndexNode.put("type", "integer");
        answerIndexNode.put("minimum", 0);
        answerIndexNode.put("maximum", 3);

        return root;
    }

    private List<ChatMessage> sanitizeHistory(List<ChatMessage> messages) {
        if (messages == null || messages.isEmpty()) {
            return List.of();
        }

        List<ChatMessage> sanitized = messages.stream()
                .filter(message -> message != null && hasText(message.content()))
                .map(message -> new ChatMessage(
                        "assistant".equals(message.role()) ? "assistant" : "user",
                        message.content().trim()))
                .toList();

        if (sanitized.size() <= 8) {
            return sanitized;
        }

        return sanitized.subList(sanitized.size() - 8, sanitized.size());
    }

    private String buildExamContext(Exam exam, List<String> noteSnippets, List<String> resourceSnippets) {
        Course course = exam.getCourse();
        StringBuilder builder = new StringBuilder();
        builder.append("- Exam: ").append(fallback(exam.getName(), "Unknown")).append('\n');
        builder.append("- Course: ").append(course != null ? fallback(course.getName(), "Unknown") : "Unknown").append('\n');
        builder.append("- Course code: ").append(course != null ? fallback(course.getCode(), "Unknown") : "Unknown").append('\n');
        builder.append("- Exam date: ").append(fallback(exam.getDate(), "Unknown")).append('\n');
        builder.append("- Room: ").append(fallback(exam.getRoom(), "TBA")).append('\n');

        if (noteSnippets != null && !noteSnippets.isEmpty()) {
            builder.append("- Study notes:\n");
            for (String note : noteSnippets.stream().limit(5).toList()) {
                builder.append("  - ").append(truncate(note, 240)).append('\n');
            }
        }

        if (resourceSnippets != null && !resourceSnippets.isEmpty()) {
            builder.append("- Resources:\n");
            for (String resource : resourceSnippets.stream().limit(5).toList()) {
                builder.append("  - ").append(truncate(resource, 120)).append('\n');
            }
        }

        return builder.toString().trim();
    }

    private String extractTextContent(JsonNode root) {
        StringBuilder builder = new StringBuilder();
        JsonNode candidatesNode = root.path("candidates");

        if (candidatesNode.isArray()) {
            for (JsonNode candidateNode : candidatesNode) {
                JsonNode partsNode = candidateNode.path("content").path("parts");
                if (!partsNode.isArray()) {
                    continue;
                }

                for (JsonNode partNode : partsNode) {
                    String text = partNode.path("text").asText("");
                    if (hasText(text)) {
                        builder.append(text);
                    }
                }
            }
        }

        return builder.toString();
    }

    private String extractJsonBody(String rawResponse) {
        String cleaned = rawResponse == null ? "" : rawResponse.trim();
        if (cleaned.startsWith("```")) {
            cleaned = cleaned.replaceFirst("^```(?:json)?\\s*", "");
            cleaned = cleaned.replaceFirst("\\s*```$", "");
        }

        int start = cleaned.indexOf('{');
        int end = cleaned.lastIndexOf('}');
        if (start >= 0 && end > start) {
            return cleaned.substring(start, end + 1);
        }

        throw AiServiceException.badProviderResponse("AI quiz payload did not contain a JSON object.");
    }

    private HttpRequest buildRequest(String systemPrompt,
            List<ChatMessage> messages,
            int responseMaxTokens,
            double temperature,
            String responseMimeType,
            JsonNode responseSchema,
            String modelName) throws IOException {
        ObjectNode payload = objectMapper.createObjectNode();
        ObjectNode systemInstructionNode = payload.putObject("systemInstruction");
        ArrayNode systemPartsNode = systemInstructionNode.putArray("parts");
        systemPartsNode.addObject().put("text", systemPrompt);

        ArrayNode messagesNode = payload.putArray("contents");
        for (ChatMessage message : sanitizeHistory(messages)) {
            ObjectNode messageNode = messagesNode.addObject();
            messageNode.put("role", "assistant".equals(message.role()) ? "model" : "user");
            ArrayNode partsNode = messageNode.putArray("parts");
            partsNode.addObject().put("text", message.content().trim());
        }

        ObjectNode generationConfigNode = payload.putObject("generationConfig");
        generationConfigNode.put("maxOutputTokens", Math.max(responseMaxTokens, 1));
        generationConfigNode.put("temperature", temperature);
        if (hasText(responseMimeType)) {
            generationConfigNode.put("responseMimeType", responseMimeType.trim());
        }
        if (responseSchema != null && !responseSchema.isMissingNode()) {
            generationConfigNode.set("responseSchema", responseSchema);
        }

        return HttpRequest.newBuilder()
                .uri(getProviderUri(modelName))
                .timeout(Duration.ofSeconds(Math.max(readTimeoutSeconds, 5)))
                .header("content-type", "application/json")
                .header("x-goog-api-key", getNormalizedApiKey())
                .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                .build();
    }

    private List<String> buildCandidateModels() {
        Set<String> models = new LinkedHashSet<>();
        if (hasText(model)) {
            models.add(model.trim());
        }

        String configuredFallbackModels = fallbackModels == null ? "" : fallbackModels;
        for (String fallbackModel : configuredFallbackModels.split(",")) {
            if (hasText(fallbackModel)) {
                models.add(fallbackModel.trim());
            }
        }

        return new ArrayList<>(models);
    }

    private boolean shouldTryFallbackModel(UpstreamError error) {
        if (error == null) {
            return false;
        }

        if (error.statusCode() == 404) {
            return true;
        }

        if (error.statusCode() == 400) {
            String lowerMessage = error.message().toLowerCase();
            return lowerMessage.contains("model")
                    || lowerMessage.contains("not found")
                    || lowerMessage.contains("unsupported");
        }

        return false;
    }

    private UpstreamError extractRemoteError(int statusCode, String responseBody, String modelName, String requestId) {
        String type = "api_error";
        String message = AI_PROVIDER_UNAVAILABLE_MESSAGE;

        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode errorNode = root.path("error");
            type = errorNode.path("status").asText(type).trim();
            message = errorNode.path("message").asText(message).trim();
            if (!hasText(message)) {
                message = AI_PROVIDER_UNAVAILABLE_MESSAGE;
            }
        } catch (Exception ignored) {
            // Fall back to a generic message.
        }

        return new UpstreamError(statusCode, type, message, requestId, modelName);
    }

    private RuntimeException toRemoteException(UpstreamError error) {
        if (error == null) {
            return AiServiceException.providerUnavailable("Unknown AI provider error.");
        }

        if (error.statusCode() == 401 || error.statusCode() == 403) {
            return new AiConfigurationException(AI_NOT_CONFIGURED_MESSAGE);
        }

        if (error.statusCode() == 400 || error.statusCode() == 404) {
            String lowerMessage = error.message().toLowerCase();
            if (lowerMessage.contains("model")
                    || lowerMessage.contains("not found")
                    || lowerMessage.contains("permission")
                    || lowerMessage.contains("authentication")
                    || lowerMessage.contains("api key")
                    || lowerMessage.contains("credential")) {
                return new AiConfigurationException(AI_NOT_CONFIGURED_MESSAGE);
            }
        }

        return AiServiceException.providerUnavailable(error.message());
    }

    private void ensureConfigured() {
        if (!hasText(getNormalizedApiKey())) {
            throw new AiConfigurationException(AI_NOT_CONFIGURED_MESSAGE);
        }

        if (!hasText(getNormalizedModel())) {
            throw new AiConfigurationException(AI_NOT_CONFIGURED_MESSAGE);
        }

        getProviderUri(model);
    }

    private URI getProviderUri(String modelName) {
        String normalizedApiUrl = getNormalizedApiUrl();
        if (!hasText(normalizedApiUrl)) {
            log.warn("Gemini API URL is missing when handling an AI request.");
            throw new AiConfigurationException(AI_NOT_CONFIGURED_MESSAGE);
        }

        String normalizedModel = getNormalizedModel();
        if (!hasText(normalizedModel)) {
            log.warn("Gemini model is missing when handling an AI request.");
            throw new AiConfigurationException(AI_NOT_CONFIGURED_MESSAGE);
        }

        String baseUrl = normalizedApiUrl.endsWith("/")
                ? normalizedApiUrl.substring(0, normalizedApiUrl.length() - 1)
                : normalizedApiUrl;

        try {
            return URI.create(baseUrl + "/models/" + normalizeSecretLikeValue(modelName) + ":generateContent");
        } catch (IllegalArgumentException exception) {
            log.error("Gemini API URL is invalid: {}", normalizedApiUrl, exception);
            throw new AiConfigurationException(AI_NOT_CONFIGURED_MESSAGE);
        }
    }

    private String getNormalizedApiKey() {
        return normalizeSecretLikeValue(apiKey);
    }

    private String getNormalizedApiUrl() {
        return normalizeSecretLikeValue(apiUrl);
    }

    private String getNormalizedModel() {
        return normalizeSecretLikeValue(model);
    }

    private String normalizeSecretLikeValue(String rawValue) {
        String value = rawValue == null ? "" : rawValue.trim();
        if (!hasText(value)) {
            return "";
        }

        if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
            value = value.substring(1, value.length() - 1).trim();
        }

        if (value.regionMatches(true, 0, "Bearer ", 0, 7)) {
            value = value.substring(7).trim();
        }

        return value;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private String fallback(String value, String fallback) {
        return hasText(value) ? value.trim() : fallback;
    }

    private String truncate(String value, int maxLength) {
        if (!hasText(value) || value.length() <= maxLength) {
            return fallback(value, "");
        }
        return value.substring(0, maxLength - 3).trim() + "...";
    }

    private String joinBullets(List<String> values) {
        if (values == null || values.isEmpty()) {
            return "- None provided";
        }

        StringBuilder builder = new StringBuilder();
        for (String value : values) {
            if (!hasText(value)) {
                continue;
            }
            builder.append("- ").append(value.trim()).append('\n');
        }

        return builder.length() == 0 ? "- None provided" : builder.toString().trim();
    }

    public record ChatMessage(String role, String content) {
    }

    public record QuizQuestion(String question, List<String> options, int correctAnswerIndex, String explanation) {
    }

    public record QuizPayload(String title, List<QuizQuestion> questions) {
    }

    public static class AiConfigurationException extends RuntimeException {
        public AiConfigurationException(String message) {
            super(message);
        }

        public String code() {
            return "AI_NOT_CONFIGURED";
        }

        public HttpStatus status() {
            return HttpStatus.SERVICE_UNAVAILABLE;
        }
    }

    public static class AiServiceException extends RuntimeException {
        private final HttpStatus status;
        private final String code;
        private final String logMessage;

        private AiServiceException(String message, HttpStatus status, String code, String logMessage) {
            super(message);
            this.status = status;
            this.code = code;
            this.logMessage = logMessage;
        }

        public static AiServiceException providerUnavailable(String logMessage) {
            return new AiServiceException(
                    AI_PROVIDER_UNAVAILABLE_MESSAGE,
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI_PROVIDER_UNAVAILABLE",
                    logMessage);
        }

        public static AiServiceException badProviderResponse(String logMessage) {
            return new AiServiceException(
                    AI_PROVIDER_UNAVAILABLE_MESSAGE,
                    HttpStatus.BAD_GATEWAY,
                    "AI_BAD_RESPONSE",
                    logMessage);
        }

        public HttpStatus status() {
            return status;
        }

        public String code() {
            return code;
        }

        public String logMessage() {
            return logMessage;
        }
    }

    private record UpstreamError(int statusCode, String type, String message, String requestId, String modelName) {
    }
}
