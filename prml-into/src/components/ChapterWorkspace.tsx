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

const chapterSource: Record<number, string> = {
  1: `def polynomial_fit(x, t, degree):
    coefficients = np.polyfit(x, t, degree)
    model = np.poly1d(coefficients)
    return model

def squared_error(model, x, t):
    residual = model(x) - t
    return 0.5 * np.sum(residual ** 2)`,
  2: `def gaussian_mle(x):
    mu = np.mean(x)
    sigma2 = np.mean((x - mu) ** 2)
    return mu, sigma2

def gaussian_density(x, mu, sigma2):
    return (1 / np.sqrt(2 * np.pi * sigma2)
            * np.exp(-(x - mu) ** 2 / (2 * sigma2)))`,
};

function lessonStatus(chapter: PrmlChapter) {
  if (chapter.phase === "implemented") return { label: "Implemented", color: "success" as const };
  if (chapter.phase === "partial") return { label: "In progress", color: "warning" as const };
  return { label: "Roadmap", color: "default" as const };
}

export default function ChapterWorkspace() {
  const navigate = useNavigate();
  const { chapterId } = useParams();
  const requestedId = Number(chapterId ?? 1);
  const chapter = PRML_CHAPTERS.find((item) => item.id === requestedId) ?? PRML_CHAPTERS[0];
  const [tab, setTab] = useState(0);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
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
    <Box sx={{ minHeight: "100vh", bgcolor: "#f5f7fb", pt: 10, pb: 5 }}>
      <Box sx={{ maxWidth: 1380, mx: "auto", px: { xs: 2, md: 3 } }}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 3 }}>
            <Card variant="outlined" sx={{ borderRadius: 3, position: { md: "sticky" }, top: 88 }}>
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
            <Card variant="outlined" sx={{ borderRadius: 3, minHeight: 650 }}>
              <Tabs
                value={tab}
                onChange={(_, value) => setTab(value)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{ px: 1, borderBottom: "1px solid", borderColor: "divider" }}
              >
                {["Overview", "Lessons", "Theory", "Python lab", "Experiments", "Assessment"].map((label) => (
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
                    <Typography color="text.secondary" sx={{ mb: 3 }}>{chapter.summary}</Typography>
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
                  </>
                )}

                {tab === 3 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Python implementation laboratory</Typography>
                    {chapterSource[chapter.id] ? (
                      <>
                        <Alert severity="info" sx={{ mb: 2 }}>
                          This lesson uses a read-only first-principles example. Arbitrary Python is not executed inside the Flask process.
                        </Alert>
                        <TextField
                          fullWidth
                          multiline
                          minRows={12}
                          value={chapterSource[chapter.id]}
                          slotProps={{ htmlInput: { readOnly: true } }}
                          sx={{ "& textarea": { fontFamily: "monospace", fontSize: 14 } }}
                        />
                      </>
                    ) : (
                      <Alert severity="warning">
                        A first-principles implementation is still planned for this chapter. Existing related laboratories remain available from the lesson list.
                      </Alert>
                    )}
                  </>
                )}

                {tab === 4 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Interactive experiments</Typography>
                    {chapter.lessons.filter((lesson) => lesson.labLink).length > 0 ? (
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

                {tab === 5 && (
                  <>
                    <Typography variant="h5" sx={{ fontWeight: 800 }} gutterBottom>Knowledge check</Typography>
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
      <TutorChat open={tutorOpen} onClose={() => setTutorOpen(false)} concept={chapter.id === 2 ? "gaussian" : "likelihood"} />
    </Box>
  );
}
