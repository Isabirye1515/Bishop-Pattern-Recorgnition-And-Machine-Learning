import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import Equation from "./Equation";
import TutorChat from "./TutorChat";
import { PRML_CHAPTERS } from "../data/chapters";
import type { PrmlChapter } from "../types/prml";

type KnowledgeChapter = {
  id: string;
  number: number;
  title: string;
  description?: string;
  summary?: string;
  themes?: string[];
  topics?: string[];
  mathematical_focus?: string;
  applications?: string;
  objectives?: string[];
  prerequisites?: string[];
  learning_topics?: Array<{
    id: string;
    title: string;
    theory?: string;
    python_lab?: string;
    experiment?: string;
    assessment?: string;
    overview?: string;
    key_ideas?: string[];
    misconceptions?: string[];
    examples?: string[];
    connections?: string[];
  }>;
};

function lessonStatus(chapter: PrmlChapter) {
  if (chapter.phase === "implemented") return { label: "Implemented", color: "success" as const };
  if (chapter.phase === "partial") return { label: "In progress", color: "warning" as const };
  return { label: "Roadmap", color: "default" as const };
}

export default function ChapterWorkspace() {
  const navigate = useNavigate();
  const { chapterId, topicId } = useParams();
  const requestedId = Number(chapterId ?? 1);
  const chapter = PRML_CHAPTERS.find((item) => item.id === requestedId) ?? PRML_CHAPTERS[0];
  const [tab, setTab] = useState(0);
  const [topicTab, setTopicTab] = useState(0);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [knowledgeChapter, setKnowledgeChapter] = useState<KnowledgeChapter | null>(null);
  const [knowledgeAvailable, setKnowledgeAvailable] = useState(true);
  const [completed, setCompleted] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("prml-completed-v2") ?? "[]");
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem("prml-completed-v2", JSON.stringify(completed));
  }, [completed]);

  useEffect(() => setTab(0), [chapter.id]);
  useEffect(() => setTopicTab(0), [topicId]);

  useEffect(() => {
    if (topicId) setTab(1);
  }, [topicId]);

  useEffect(() => {
    let active = true;
    setKnowledgeChapter(null);
    fetch("/api/knowledge/chapters")
      .then((response) => {
        if (!response.ok) throw new Error("Knowledge graph unavailable.");
        return response.json();
      })
      .then((payload: { chapters?: KnowledgeChapter[] }) => {
        if (!active) return;
        setKnowledgeChapter(
          (payload.chapters ?? []).find((item) => item.number === chapter.id) ?? null,
        );
        setKnowledgeAvailable(true);
      })
      .catch(() => {
        if (active) setKnowledgeAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [chapter.id]);

  const progress = useMemo(
    () => Math.round((completed.length / PRML_CHAPTERS.length) * 100),
    [completed],
  );

  const status = lessonStatus(chapter);

  const checkAnswer = () => {
    const text = answer.toLowerCase();
    if (chapter.id === 1) {
      if (text.includes("degree") && (text.includes("test") || text.includes("training"))) {
        setFeedback("Good reasoning: model complexity changes both training fit and test generalization.");
      } else {
        setFeedback("You are close. Connect the degree of the polynomial to overfitting and generalization.");
      }
    } else if (chapter.id === 2) {
      if (text.includes("mean") && text.includes("variance")) {
        setFeedback("Excellent: $\\mu$ locates the Gaussian and $\\sigma^2$ controls its spread.");
      } else {
        setFeedback("State both Gaussian parameters: $\\mu$ and $\\sigma^2$, then explain their roles.");
      }
    } else {
      setFeedback("Review Bishop's notation and identify the observation, parameter, and model assumptions.");
    }
  };

  const markComplete = () => {
    setCompleted((current) =>
      current.includes(String(chapter.id))
        ? current
        : [...current, String(chapter.id)],
    );
  };

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "transparent", pt: 11, pb: 6 }}>
      <Box sx={{ maxWidth: 1380, mx: "auto", px: { xs: 2, md: 3 } }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 3 }}>
            <Card
              variant="outlined"
              sx={{
                borderRadius: 4,
                position: { md: "sticky" },
                top: 88,
                overflow: "hidden",
                boxShadow: "0 18px 45px rgba(30,41,59,0.08)",
              }}
            >
              <Box sx={{ height: 5, background: "linear-gradient(90deg,#6366f1,#0ea5e9,#14b8a6)" }} />
              <CardContent>
                <Typography variant="overline" color="text.secondary">PRML roadmap</Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, mb: 1 }}>14 chapters</Typography>
                <Box sx={{ mb: 2 }}>
                  <LinearProgress
                    variant="determinate"
                    value={progress}
                    sx={{ height: 8, borderRadius: 4 }}
                  />
                  <Typography variant="caption" color="text.secondary">
                    {completed.length} of 14 chapters completed
                  </Typography>
                </Box>
                <Divider sx={{ mb: 1 }} />
                {PRML_CHAPTERS.map((item) => (
                  <Button
                    key={item.id}
                    fullWidth
                    color="inherit"
                    onClick={() => navigate(`/chapters/${item.id}`)}
                    sx={{
                      justifyContent: "flex-start",
                      px: 1,
                      py: 0.85,
                      bgcolor: item.id === chapter.id ? "action.selected" : "transparent",
                      textAlign: "left",
                    }}
                  >
                    <Chip
                      size="small"
                      label={item.id}
                      color={completed.includes(String(item.id)) ? "success" : "default"}
                      sx={{ mr: 1 }}
                    />
                    <Typography variant="body2">{item.title}</Typography>
                  </Button>
                ))}
              </CardContent>
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 9 }}>
            <Card
              variant="outlined"
              sx={{
                borderRadius: 4,
                minHeight: 650,
                overflow: "hidden",
                boxShadow: "0 22px 55px rgba(30,41,59,0.10)",
                borderColor: "rgba(148,163,184,0.35)",
              }}
            >
              <Tabs
                value={tab}
                onChange={(_, value) => setTab(value)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{
                  px: 1,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                  "& .MuiTab-root": { textTransform: "none", fontWeight: 700, minHeight: 64 },
                  "& .Mui-selected": { color: "#4f46e5" },
                }}
              >
                {["Overview", "Lessons", "Theory", "Experiments", "Assessment"].map((label) => (
                  <Tab key={label} label={label} />
                ))}
              </Tabs>

              <Box sx={{ p: { xs: 2, md: 3 } }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2, flexWrap: "wrap" }}>
                  <Chip label={`Chapter ${chapter.id}`} color="primary" variant="outlined" />
                  <Chip label={status.label} color={status.color} size="small" />
                  <Button size="small" variant="outlined" onClick={() => setTutorOpen(true)} sx={{ ml: "auto" }}>
                    Ask Bishop Tutor
                  </Button>
                </Box>

                {tab === 0 && (
                  <>
                    <Typography variant="h4" sx={{ fontWeight: 800 }} gutterBottom>{chapter.title}</Typography>
                    <Typography color="text.secondary" sx={{ mb: 3 }}>
                      {knowledgeChapter?.description ?? chapter.summary}
                    </Typography>
                    {!knowledgeAvailable && (
                      <Alert severity="info" sx={{ mb: 2 }}>
                        The knowledge graph is unavailable. Showing the built-in chapter overview.
                      </Alert>
                    )}
                    {(knowledgeChapter?.themes?.length || knowledgeChapter?.topics?.length) ? (
                      <Grid container spacing={2} sx={{ mb: 2 }}>
                        {knowledgeChapter.themes?.length ? (
                          <Grid size={{ xs: 12, md: 6 }}>
                            <Card variant="outlined" sx={{ height: "100%" }}>
                              <CardContent>
                                <Typography variant="h6">Themes</Typography>
                                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 1 }}>
                                  {knowledgeChapter.themes.map((theme) => (
                                    <Chip key={theme} label={theme} size="small" />
                                  ))}
                                </Box>
                              </CardContent>
                            </Card>
                          </Grid>
                        ) : null}
                        {knowledgeChapter.topics?.length ? (
                          <Grid size={{ xs: 12, md: 6 }}>
                            <Card variant="outlined" sx={{ height: "100%" }}>
                              <CardContent>
                                <Typography variant="h6">Topics covered</Typography>
                                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 1 }}>
                                  {knowledgeChapter.topics.map((topic) => (
                                    <Chip key={topic} label={topic} size="small" variant="outlined" />
                                  ))}
                                </Box>
                              </CardContent>
                            </Card>
                          </Grid>
                        ) : null}
                      </Grid>
                    ) : null}
                    {(knowledgeChapter?.mathematical_focus || knowledgeChapter?.applications) ? (
                      <Grid container spacing={2} sx={{ mb: 2 }}>
                        {knowledgeChapter.mathematical_focus ? (
                          <Grid size={{ xs: 12, md: 6 }}>
                            <Card variant="outlined" sx={{ height: "100%" }}>
                              <CardContent>
                                <Typography variant="h6">Mathematical focus</Typography>
                                <Typography color="text.secondary" sx={{ mt: 1 }}>
                                  {knowledgeChapter.mathematical_focus}
                                </Typography>
                              </CardContent>
                            </Card>
                          </Grid>
                        ) : null}
                        {knowledgeChapter.applications ? (
                          <Grid size={{ xs: 12, md: 6 }}>
                            <Card variant="outlined" sx={{ height: "100%" }}>
                              <CardContent>
                                <Typography variant="h6">Applications</Typography>
                                <Typography color="text.secondary" sx={{ mt: 1 }}>
                                  {knowledgeChapter.applications}
                                </Typography>
                              </CardContent>
                            </Card>
                          </Grid>
                        ) : null}
                      </Grid>
                    ) : null}
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Card variant="outlined" sx={{ height: "100%" }}>
                          <CardContent>
                            <Typography variant="h6">Learning objectives</Typography>
                            <Box component="ul" sx={{ pl: 2 }}>
                              {chapter.objectives.map((objective) => (
                                <Typography component="li" key={objective}>{objective}</Typography>
                              ))}
                            </Box>
                          </CardContent>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 12, md: 6 }}>
                        <Card variant="outlined" sx={{ height: "100%" }}>
                          <CardContent>
                            <Typography variant="h6">Prerequisites</Typography>
                            {chapter.prerequisites.map((prerequisite) => (
                              <Chip key={prerequisite} label={prerequisite} sx={{ m: 0.25 }} />
                            ))}
                          </CardContent>
                        </Card>
                      </Grid>
                    </Grid>
                  </>
                )}

                {tab === 1 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Concept lessons</Typography>
                    {topicId && knowledgeChapter?.learning_topics?.length ? (
                      (() => {
                        const selectedTopic = knowledgeChapter.learning_topics.find((topic) => topic.id === topicId);
                        return selectedTopic ? (
                          <Card variant="outlined" sx={{ mb: 3, borderColor: "primary.main" }}>
                            <CardContent>
                              <Chip label="Selected topic" color="primary" size="small" sx={{ mb: 1 }} />
                              <Typography variant="h5">{selectedTopic.title}</Typography>
                              <Tabs
                                value={topicTab}
                                onChange={(_, value) => setTopicTab(value)}
                                variant="scrollable"
                                sx={{ mt: 2, borderBottom: "1px solid", borderColor: "divider" }}
                              >
                                {["Overview", "Theory", "Experiment", "Assessment"].map((label) => (
                                  <Tab key={label} label={label} sx={{ textTransform: "none", fontWeight: 700 }} />
                                ))}
                              </Tabs>

                              {topicTab === 0 && (
                                <Box sx={{ mt: 2.5 }}>
                                  {selectedTopic.overview && (
                                    <Card variant="outlined" sx={{ mb: 2, bgcolor: "primary.50" }}>
                                      <CardContent>
                                        <Typography variant="h6" gutterBottom>Topic overview</Typography>
                                        <Typography>{selectedTopic.overview}</Typography>
                                      </CardContent>
                                    </Card>
                                  )}
                                  {selectedTopic.key_ideas?.length ? (
                                    <Card variant="outlined" sx={{ mb: 2 }}>
                                      <CardContent>
                                        <Typography variant="h6" gutterBottom>Key ideas</Typography>
                                        {selectedTopic.key_ideas.map((idea) => (
                                          <Typography component="li" key={idea} sx={{ ml: 2, mb: 0.5 }}>{idea}</Typography>
                                        ))}
                                      </CardContent>
                                    </Card>
                                  ) : null}
                                  {selectedTopic.connections?.length ? (
                                    <Typography color="text.secondary">
                                      Related concepts: {selectedTopic.connections.join(", ")}
                                    </Typography>
                                  ) : null}
                                </Box>
                              )}

                              {topicTab === 1 && (
                                <Grid container spacing={2} sx={{ mt: 0.5 }}>
                                  <Grid size={{ xs: 12, md: 7 }}>
                                    <Card variant="outlined" sx={{ height: "100%" }}>
                                      <CardContent>
                                        <Typography variant="h6" gutterBottom>Foundations and theory</Typography>
                                        <Typography>{selectedTopic.theory || "Theory details are not seeded for this topic."}</Typography>
                                      </CardContent>
                                    </Card>
                                  </Grid>
                                  <Grid size={{ xs: 12, md: 5 }}>
                                    <Card variant="outlined" sx={{ height: "100%" }}>
                                      <CardContent>
                                        <Typography variant="h6" gutterBottom>Common misconceptions</Typography>
                                        {selectedTopic.misconceptions?.length ? selectedTopic.misconceptions.map((item) => (
                                          <Typography component="li" key={item} sx={{ ml: 2, mb: 0.75 }}>{item}</Typography>
                                        )) : <Typography color="text.secondary">No misconceptions are seeded for this topic.</Typography>}
                                      </CardContent>
                                    </Card>
                                  </Grid>
                                  {selectedTopic.examples?.length ? (
                                    <Grid size={{ xs: 12 }}>
                                      <Card variant="outlined">
                                        <CardContent>
                                          <Typography variant="h6" gutterBottom>Worked contexts and examples</Typography>
                                          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                                            {selectedTopic.examples.map((example) => (
                                              <Chip key={example} label={example} variant="outlined" />
                                            ))}
                                          </Box>
                                        </CardContent>
                                      </Card>
                                    </Grid>
                                  ) : null}
                                </Grid>
                              )}

                              {topicTab === 2 && (
                                <Card variant="outlined" sx={{ mt: 2.5 }}>
                                  <CardContent>
                                    <Typography variant="h6" gutterBottom>Experiment</Typography>
                                    <Typography>{selectedTopic.experiment || "No experiment is seeded for this topic."}</Typography>
                                    {selectedTopic.examples?.length ? (
                                      <>
                                        <Divider sx={{ my: 2 }} />
                                        <Typography variant="subtitle2" gutterBottom>Suggested contexts</Typography>
                                        {selectedTopic.examples.map((example) => (
                                          <Typography component="li" key={example} sx={{ ml: 2 }}>{example}</Typography>
                                        ))}
                                      </>
                                    ) : null}
                                  </CardContent>
                                </Card>
                              )}

                              {topicTab === 3 && (
                                <Card variant="outlined" sx={{ mt: 2.5 }}>
                                  <CardContent>
                                    <Typography variant="h6" gutterBottom>Assessment</Typography>
                                    <Typography>{selectedTopic.assessment || "No assessment prompt is seeded for this topic."}</Typography>
                                    {selectedTopic.key_ideas?.length ? (
                                      <>
                                        <Divider sx={{ my: 2 }} />
                                        <Typography variant="subtitle2" gutterBottom>Use these ideas in your answer</Typography>
                                        {selectedTopic.key_ideas.map((idea) => (
                                          <Typography component="li" key={idea} sx={{ ml: 2 }}>{idea}</Typography>
                                        ))}
                                      </>
                                    ) : null}
                                  </CardContent>
                                </Card>
                              )}
                            </CardContent>
                          </Card>
                        ) : (
                          <Alert severity="warning" sx={{ mb: 2 }}>The requested topic could not be found in this chapter.</Alert>
                        );
                      })()
                    ) : null}
                    {chapter.lessons.map((lesson) => (
                      <Card variant="outlined" key={lesson.title} sx={{ mb: 1.5 }}>
                        <CardContent sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                          <Chip label={lesson.mode} size="small" />
                          <Box sx={{ flex: 1 }}>
                            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{lesson.title}</Typography>
                            <Typography variant="body2" color="text.secondary">{lesson.description}</Typography>
                          </Box>
                          {lesson.labLink && (
                            <Button variant="outlined" onClick={() => navigate(lesson.labLink!)}>Open lab</Button>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                    {knowledgeChapter?.learning_topics?.map((topic) => (
                      <Card
                        variant="outlined"
                        key={topic.id}
                        sx={{ mb: 1.5, cursor: "pointer" }}
                        onClick={() => navigate(`/chapters/${chapter.id}/topics/${topic.id}`)}
                      >
                        <CardContent>
                          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{topic.title}</Typography>
                          <Typography variant="body2" color="text.secondary">
                            Open theory, experiment, and assessment.
                          </Typography>
                        </CardContent>
                      </Card>
                    ))}
                  </>
                )}

                {tab === 2 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Bishop's key equations</Typography>
                    {chapter.keyEquations.map((equation) => (
                      <Card variant="outlined" sx={{ mb: 2 }} key={equation}>
                        <CardContent><Equation latex={equation} block /></CardContent>
                      </Card>
                    ))}
                    {knowledgeChapter?.learning_topics?.map((topic) => (
                      <Card variant="outlined" sx={{ mb: 2 }} key={topic.id}>
                        <CardContent>
                          <Typography variant="h6">{topic.title}</Typography>
                          <Typography color="text.secondary" sx={{ mt: 1 }}>{topic.theory}</Typography>
                        </CardContent>
                      </Card>
                    ))}
                  </>
                )}

                {tab === 3 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Interactive experiments</Typography>
                    {knowledgeChapter?.learning_topics?.length ? (
                      <Grid container spacing={2}>
                        {knowledgeChapter.learning_topics.map((topic) => (
                          <Grid size={{ xs: 12, sm: 6 }} key={topic.id}>
                            <Card variant="outlined" sx={{ height: "100%" }}>
                              <CardContent>
                                <Typography variant="h6">{topic.title}</Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                                  {topic.experiment}
                                </Typography>
                              </CardContent>
                            </Card>
                          </Grid>
                        ))}
                      </Grid>
                    ) : chapter.lessons.filter((lesson) => lesson.labLink).length > 0 ? (
                      <Grid container spacing={2}>
                        {chapter.lessons.filter((lesson) => lesson.labLink).map((lesson) => (
                          <Grid size={{ xs: 12, sm: 6 }} key={lesson.title}>
                            <Card variant="outlined" sx={{ height: "100%" }}>
                              <CardContent>
                                <Typography variant="h6">{lesson.title}</Typography>
                                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{lesson.description}</Typography>
                                <Button variant="contained" onClick={() => navigate(lesson.labLink!)}>Run experiment</Button>
                              </CardContent>
                            </Card>
                          </Grid>
                        ))}
                      </Grid>
                    ) : (
                      <Alert severity="info">This chapter is in the implementation roadmap. Its mathematical prerequisites and lessons are mapped for future laboratory work.</Alert>
                    )}
                  </>
                )}

                {tab === 4 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Knowledge check</Typography>
                    {knowledgeChapter?.learning_topics?.length ? (
                      knowledgeChapter.learning_topics.map((topic) => (
                        <Card variant="outlined" sx={{ mb: 2 }} key={topic.id}>
                          <CardContent>
                            <Typography variant="h6">{topic.title}</Typography>
                            <Typography color="text.secondary" sx={{ mt: 1 }}>{topic.assessment}</Typography>
                          </CardContent>
                        </Card>
                      ))
                    ) : null}
                    <Typography sx={{ mb: 2 }}>
                      {chapter.id === 1
                        ? "Explain how polynomial degree affects training fit and test generalization."
                        : chapter.id === 2
                          ? "Identify the role of $\\mu$ and $\\sigma^2$ in the univariate Gaussian."
                          : "Explain one central idea from this chapter and identify an assumption Bishop makes."}
                    </Typography>
                    <TextField
                      fullWidth
                      multiline
                      minRows={4}
                      value={answer}
                      onChange={(event) => setAnswer(event.target.value)}
                    />
                    <Box sx={{ display: "flex", gap: 1, mt: 2 }}>
                      <Button variant="contained" onClick={checkAnswer}>Submit reasoning</Button>
                      <Button variant="outlined" onClick={markComplete}>
                        {completed.includes(String(chapter.id)) ? "Completed" : "Mark complete"}
                      </Button>
                    </Box>
                    {feedback && <Alert sx={{ mt: 2 }} severity="info">{feedback}</Alert>}
                  </>
                )}
              </Box>
            </Card>
          </Grid>
        </Grid>
      </Box>
      <TutorChat
        key={`${chapter.id}-${chapter.title}`}
        open={tutorOpen}
        onClose={() => setTutorOpen(false)}
        concept={`Chapter ${chapter.id}: ${chapter.title}. ${knowledgeChapter?.description ?? chapter.summary}`}
        studioContext={knowledgeChapter?.mathematical_focus ?? chapter.summary}
      />
    </Box>
  );
}
