import React from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Drawer,
  List,
  ListItemButton,
  ListItemText,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import TutorChat from "./TutorChat";

type Capability = {
  id: string;
  name: string;
  purpose: string;
  domain: string;
  executable: boolean;
};

type Route = {
  id: string;
  name: string;
  purpose: string;
  domain: string;
  route?: string;
  required_inputs?: string[];
};

type Chapter = {
  id: string;
  title: string;
  number: number;
  prerequisites: string[];
  concepts?: string[];
  algorithms?: string[];
  tools?: string[];
  overview_description?: string;
  theory_description?: string;
  experiment_description?: string;
  assessment_description?: string;
};

type Goal = {
  id: string;
  title: string;
  steps: Array<{ order: number; title: string; instructions?: string; route: string }>;
};

type LearningTopic = {
  id: string;
  title: string;
  theory?: string;
  python_lab?: string;
  experiment?: string;
  assessment?: string;
  chapter_id: string;
  chapter_number: number;
  chapter_title: string;
};

const capabilityRoutes: Record<string, string> = {
  distribution_explorer: "/guassian",
  gaussian_mle: "/learn",
  multivariate_gaussian: "/learn",
  polynomial_regression: "/polynomial-fit",
  linear_models: "/linear-models",
  graphical_models: "/graphical-models",
  neural_network: "/neural-network",
  mixture_density_network: "/neural-network/multidimensional",
  hessian: "/neural-network/multidimensional",
};

export default function IntelligenceWorkspace({
  open,
  onClose,
  context,
  path,
  navigate,
  initialTab = 0,
  contextGuidanceEnabled = false,
}: {
  open: boolean;
  onClose: () => void;
  context: string;
  path: string;
  navigate: (path: string) => void;
  initialTab?: number;
  contextGuidanceEnabled?: boolean;
}) {
  const [tab, setTab] = React.useState(0);
  const [query, setQuery] = React.useState("");
  const [routes, setRoutes] = React.useState<Route[]>([]);
  const [intent, setIntent] = React.useState("");
  const [capabilities, setCapabilities] = React.useState<Capability[]>([]);
  const [chapters, setChapters] = React.useState<Chapter[]>([]);
  const [goals, setGoals] = React.useState<Goal[]>([]);
  const [topics, setTopics] = React.useState<LearningTopic[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [parameters, setParameters] = React.useState("{}");
  const [selectedCapability, setSelectedCapability] = React.useState("");
  const [execution, setExecution] = React.useState<Record<string, unknown> | null>(null);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  React.useEffect(() => {
    if (!open) return;
    Promise.all([
      fetch("/api/capabilities").then((response) => response.json()),
      fetch("/api/knowledge/chapters").then((response) => response.json()),
      fetch("/api/knowledge/goals").then((response) => response.json()),
      fetch("/api/knowledge/topics").then((response) => response.json()),
    ])
      .then(([capabilityData, chapterData, goalData, topicData]) => {
        setCapabilities(capabilityData.capabilities || []);
        setChapters(chapterData.chapters || []);
        setGoals(goalData.goals || []);
        setTopics(topicData.topics || []);
      })
      .catch(() => setError("Could not load repository intelligence data."));
  }, [open]);

  const search = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/intelligence/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent: query, message: query, context: { path, page: context } }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Workflow search failed.");
      setRoutes(payload.routes || []);
      setIntent(payload.intent?.intent || "");
      setTab(0);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Workflow search failed.");
    } finally {
      setLoading(false);
    }
  };

  const execute = async () => {
    if (!selectedCapability) return;
    setLoading(true);
    setError("");
    setExecution(null);
    try {
      const parsed = JSON.parse(parameters);
      const response = await fetch("/api/workflows/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capability_id: selectedCapability, parameters: parsed }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Workflow execution failed.");
      setExecution(payload);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Workflow execution failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          sx: {
            width: { xs: "100vw", sm: 560 },
            background: "linear-gradient(180deg,#ffffff 0%,#f8fafc 100%)",
          },
        },
      }}
    >
      <Box
        sx={{
          width: "100%",
          minHeight: "100%",
          p: { xs: 2, sm: 2.5 },
          backgroundImage: "radial-gradient(circle at 100% 0%,rgba(99,102,241,.12),transparent 22rem)",
        }}
        role="region"
        aria-label="Repository intelligence"
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
          <Box>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>PRML assistant</Typography>
            <Typography variant="h5" sx={{ fontWeight: 850 }}>Repository Intelligence</Typography>
          </Box>
          <Button variant="text" onClick={onClose}>Close</Button>
        </Box>
        <Stack direction="row" spacing={1} sx={{ mt: 1, mb: 2 }}>
          <Chip size="small" label={`Current: ${context}`} />
          <Chip size="small" variant="outlined" label={path} />
        </Stack>
        <Stack direction="row" spacing={1}>
          <TextField
            fullWidth
            size="small"
            label="Search workflows or describe a task"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") search(); }}
          />
          <Button variant="contained" onClick={search} disabled={loading || !query.trim()}>
            {loading ? <CircularProgress size={20} /> : "Ask"}
          </Button>
        </Stack>
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
        <Tabs
          value={tab}
          onChange={(_, value) => setTab(value)}
          variant="scrollable"
          sx={{
            mt: 2,
            borderBottom: 1,
            borderColor: "divider",
            "& .MuiTab-root": { textTransform: "none", fontWeight: 700 },
            "& .Mui-selected": { color: "primary.main" },
          }}
        >
          <Tab label="Results" />
          <Tab label="Capabilities" />
          <Tab label="Learning graph" />
          <Tab label="Execute" />
          <Tab label="Tutor" />
          <Tab label="Page guide" />
        </Tabs>

        {tab === 0 && (
          <Box sx={{ mt: 2 }}>
            {intent && <Typography variant="caption" color="text.secondary">Detected intent: {intent}</Typography>}
            <List>
              {routes.map((route) => (
                <ListItemButton
                  key={route.id}
                  onClick={() => {
                    const target = route.route || capabilityRoutes[route.id];
                    if (target) navigate(target);
                    onClose();
                  }}
                >
                  <ListItemText
                    primary={route.name}
                    secondary={
                      <>
                        <Typography component="span" variant="body2" color="text.secondary">
                          {route.domain}: {route.purpose}
                        </Typography>
                        {route.required_inputs?.length ? (
                          <Box component="span" sx={{ display: "block", mt: 0.75 }}>
                            <Typography component="span" variant="caption" sx={{ fontWeight: 800 }}>
                              Required input:
                            </Typography>
                            <Typography component="span" variant="caption" color="text.secondary">
                              {" "}{route.required_inputs.join(" · ")}
                            </Typography>
                          </Box>
                        ) : null}
                      </>
                    }
                  />
                </ListItemButton>
              ))}
            </List>
            {!routes.length && <Typography color="text.secondary">Describe a task to discover relevant workflows.</Typography>}
          </Box>
        )}

        {tab === 1 && (
          <List sx={{ mt: 1 }}>
            {capabilities.map((capability) => (
              <React.Fragment key={capability.id}>
                <ListItemButton
                  onClick={() => {
                    setSelectedCapability(capability.id);
                    setTab(3);
                  }}
                >
                  <ListItemText
                    primary={capability.name}
                    secondary={`${capability.domain} — ${capability.purpose}`}
                  />
                  <Chip size="small" label={capability.executable ? "Executable" : "Studio"} />
                </ListItemButton>
                <Divider />
              </React.Fragment>
            ))}
            <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>Chapter knowledge capabilities</Typography>
            {topics.map((topic) => (
              <React.Fragment key={topic.id}>
                <ListItemButton
                  onClick={() => {
                    navigate(`/chapters/${topic.chapter_number}/topics/${topic.id}`);
                    onClose();
                  }}
                >
                  <ListItemText
                    primary={topic.title}
                    secondary={`Chapter ${topic.chapter_number}: ${topic.chapter_title} — theory, lab, experiment, assessment`}
                  />
                  <Chip size="small" label="Knowledge" />
                </ListItemButton>
                <Divider />
              </React.Fragment>
            ))}
          </List>
        )}

        {tab === 2 && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="h6">Chapters</Typography>
            {chapters.map((chapter) => (
              <Box key={chapter.id} sx={{ mt: 1.5 }}>
                <Typography variant="subtitle1">{chapter.number}. {chapter.title}</Typography>
                {chapter.prerequisites?.length ? (
                  <Typography variant="caption" color="text.secondary">
                    Prerequisites: {chapter.prerequisites.join(", ")}
                  </Typography>
                ) : null}
                {chapter.concepts?.length ? (
                  <Typography variant="caption" color="text.secondary" component="div">
                    Concepts: {chapter.concepts.filter(Boolean).slice(0, 8).join(", ")}
                  </Typography>
                ) : null}
                {chapter.algorithms?.length ? (
                  <Typography variant="caption" color="text.secondary" component="div">
                    Algorithms: {chapter.algorithms.filter(Boolean).slice(0, 6).join(", ")}
                  </Typography>
                ) : null}
                {chapter.tools?.length ? (
                  <Typography variant="caption" color="text.secondary" component="div">
                    Math tools: {chapter.tools.filter(Boolean).slice(0, 6).join(", ")}
                  </Typography>
                ) : null}
                {topics.filter((topic) => topic.chapter_id === chapter.id).map((topic) => (
                  <ListItemButton
                    key={topic.id}
                    sx={{ pl: 2 }}
                    onClick={() => {
                      navigate(`/chapters/${topic.chapter_number}/topics/${topic.id}`);
                      onClose();
                    }}
                  >
                    <ListItemText
                      primary={topic.title}
                      secondary="Theory · Python lab · Experiment · Assessment"
                    />
                  </ListItemButton>
                ))}
              </Box>
            ))}
            <Typography variant="h6" sx={{ mt: 3 }}>Guided goals</Typography>
            {goals.map((goal) => (
              <Box key={goal.id} sx={{ mt: 1.5 }}>
                <Typography variant="subtitle1">{goal.title}</Typography>
                {goal.steps?.map((step) => (
                  <ListItemButton key={`${goal.id}-${step.order}`} onClick={() => navigate(step.route)}>
                    <ListItemText primary={`${step.order}. ${step.title}`} secondary={step.route} />
                  </ListItemButton>
                ))}
              </Box>
            ))}
          </Box>
        )}

        {tab === 3 && (
          <Box sx={{ mt: 2 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Executable capability"
              value={selectedCapability}
              onChange={(event) => setSelectedCapability(event.target.value)}
              slotProps={{ select: { native: true } }}
            >
              <option value="" />
              {capabilities.filter((item) => item.executable).map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </TextField>
            <TextField
              fullWidth
              multiline
              minRows={5}
              label="Parameters JSON"
              value={parameters}
              onChange={(event) => setParameters(event.target.value)}
              sx={{ mt: 2 }}
            />
            <Button variant="contained" sx={{ mt: 1 }} onClick={execute} disabled={!selectedCapability || loading}>
              Run workflow
            </Button>
            {execution && (
              <Alert severity="success" sx={{ mt: 2 }}>
                <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{JSON.stringify(execution, null, 2)}</pre>
              </Alert>
            )}
          </Box>
        )}
        {tab === 4 && (
          <Box sx={{ mt: 2, height: 560, minHeight: 0, border: "1px solid", borderColor: "divider", borderRadius: 3, overflow: "hidden" }}>
            <TutorChat
              open
              embedded
              onClose={onClose}
              concept={`Repository context: ${context} (${path})`}
              studioContext={`Current page: ${path}`}
            />
          </Box>
        )}
        {tab === 5 && (
          <Box sx={{ mt: 2 }}>
            {!contextGuidanceEnabled ? (
              <Alert severity="info">
                Turn on Context guidance in your account menu to show page-specific user guides automatically.
              </Alert>
            ) : (
              <>
                <Typography variant="h6" gutterBottom>Page guidance</Typography>
                {path.includes("/chapters") && (() => {
                  const chapterNumber = Number(path.match(/\/chapters\/(\d+)/)?.[1]);
                  const chapter = chapters.find((item) => item.number === chapterNumber);
                  return chapter ? (
                    <Box sx={{ mt: 1.5, p: 2, border: "1px solid", borderColor: "divider", borderRadius: 3, bgcolor: "background.paper" }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Chapter {chapter.number}: {chapter.title}</Typography>
                      {[
                        ["Overview", chapter.overview_description],
                        ["Theory", chapter.theory_description],
                        ["Experiment", chapter.experiment_description],
                        ["Assessment", chapter.assessment_description],
                      ].map(([label, description]) => (
                        <Box key={label} sx={{ mt: 1.25 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{label}</Typography>
                          <Typography variant="caption" color="text.secondary">{description}</Typography>
                        </Box>
                      ))}
                    </Box>
                  ) : null;
                })()}
                {goals
                  .filter((goal) => {
                    const routeText = `${goal.id} ${goal.title} ${goal.steps.map((step) => `${step.route} ${step.title}`).join(" ")}`.toLowerCase();
                    const normalizeRoute = (route: string) =>
                      route.replace(/\/+$/, "").toLowerCase() || "/";
                    const page = normalizeRoute(path);
                    const opensCurrentPage = goal.steps.some((step) => {
                      const route = normalizeRoute(step.route);
                      return page === route || (route !== "/" && page.startsWith(`${route}/`));
                    });
                    return (
                      opensCurrentPage ||
                      (page.includes("/linear-models/test") && routeText.includes("test-linear-model")) ||
                      (page.includes("/neural-network/test") && routeText.includes("test-neural-network")) ||
                      (page.includes("/graphical-models/test") && routeText.includes("test-graphical-model")) ||
                      (page.includes("/linear-models") && routeText.includes("linear-model")) ||
                      (page.includes("/neural-network") && routeText.includes("neural-network")) ||
                      (page.includes("/graphical-models") && routeText.includes("graphical-model")) ||
                      (page.includes("/chapters") && routeText.includes("chapter-reading")) ||
                      (page === "/" && routeText.includes("navigate-prml-platform"))
                    );
                  })
                  .slice(0, 3)
                  .map((goal) => (
                    <CardLikeGuide key={goal.id} goal={goal} navigate={navigate} />
                  ))}
              </>
            )}
          </Box>
        )}
      </Box>
    </Drawer>
  );
}

function CardLikeGuide({
  goal,
  navigate,
}: {
  goal: Goal;
  navigate: (path: string) => void;
}) {
  return (
    <Box sx={{ mt: 1.5, p: 2, border: "1px solid", borderColor: "divider", borderRadius: 3, bgcolor: "background.paper" }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>{goal.title}</Typography>
      {goal.steps
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((step) => (
          <Box key={`${goal.id}-${step.order}`} sx={{ mt: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>{step.order}. {step.title}</Typography>
            <Typography variant="caption" color="text.secondary">{step.route}</Typography>
            {step.instructions && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {step.instructions}
              </Typography>
            )}
          </Box>
        ))}
      {goal.steps[0]?.route && (
        <Button size="small" sx={{ mt: 1.5 }} onClick={() => navigate(goal.steps[0].route)}>Open first step</Button>
      )}
    </Box>
  );
}
