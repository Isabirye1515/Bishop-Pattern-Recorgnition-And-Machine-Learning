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
};

type Chapter = {
  id: string;
  title: string;
  number: number;
  prerequisites: string[];
};

type Goal = {
  id: string;
  title: string;
  steps: Array<{ order: number; title: string; route: string }>;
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
}: {
  open: boolean;
  onClose: () => void;
  context: string;
  path: string;
  navigate: (path: string) => void;
}) {
  const [tab, setTab] = React.useState(0);
  const [query, setQuery] = React.useState("");
  const [routes, setRoutes] = React.useState<Route[]>([]);
  const [intent, setIntent] = React.useState("");
  const [capabilities, setCapabilities] = React.useState<Capability[]>([]);
  const [chapters, setChapters] = React.useState<Chapter[]>([]);
  const [goals, setGoals] = React.useState<Goal[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState("");
  const [parameters, setParameters] = React.useState("{}");
  const [selectedCapability, setSelectedCapability] = React.useState("");
  const [execution, setExecution] = React.useState<Record<string, unknown> | null>(null);

  React.useEffect(() => {
    if (!open) return;
    Promise.all([
      fetch("/api/capabilities").then((response) => response.json()),
      fetch("/api/knowledge/chapters").then((response) => response.json()),
      fetch("/api/knowledge/goals").then((response) => response.json()),
    ])
      .then(([capabilityData, chapterData, goalData]) => {
        setCapabilities(capabilityData.capabilities || []);
        setChapters(chapterData.chapters || []);
        setGoals(goalData.goals || []);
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
    <Drawer anchor="right" open={open} onClose={onClose}>
      <Box sx={{ width: { xs: "100vw", sm: 520 }, p: 2.5 }} role="region" aria-label="Repository intelligence">
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
          <Typography variant="h5">Repository Intelligence</Typography>
          <Button onClick={onClose}>Close</Button>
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
          sx={{ mt: 2, borderBottom: 1, borderColor: "divider" }}
        >
          <Tab label="Results" />
          <Tab label="Capabilities" />
          <Tab label="Learning graph" />
          <Tab label="Execute" />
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
                  <ListItemText primary={route.name} secondary={`${route.domain}: ${route.purpose}`} />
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
          </List>
        )}

        {tab === 2 && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="h6">Chapters</Typography>
            {chapters.map((chapter) => (
              <Typography key={chapter.id} variant="body2" sx={{ mt: 0.75 }}>
                {chapter.number}. {chapter.title}
                {chapter.prerequisites?.length ? ` — prerequisites: ${chapter.prerequisites.join(", ")}` : ""}
              </Typography>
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
      </Box>
    </Drawer>
  );
}
