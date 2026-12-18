import React from "react";

import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Toolbar,
  Typography,
  Menu,
  MenuItem,
  Collapse,
  Tooltip,
  FormControlLabel,
  Switch,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Button,
} from "@mui/material";

import MenuIcon from "@mui/icons-material/Menu";
import {
  AccountCircle,
  ExpandLess,
  ExpandMore,
  PersonalVideo,
  AutoStories,
  Psychology as PsychologyIcon,
  Hub as IntelligenceIcon,
} from "@mui/icons-material";

import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";

import { Chapters, type Chapter } from "../utils";
import IntelligenceWorkspace from "./IntelligenceWorkspace";

const drawerWidth = 320;

const pageContextLabels: Array<[RegExp, string]> = [
  [/^\/neural-network/, "Neural Network workflow"],
  [/^\/linear-models/, "Linear Models workflow"],
  [/^\/graphical-models/, "Graphical Models workflow"],
  [/^\/guassian/, "Distribution Explorer"],
  [/^\/polynomial-fit/, "Polynomial Regression"],
  [/^\/learn|^\/chapters/, "Learning workspace"],
  [/^\/$/, "Platform overview"],
];

interface ChapterItemProps {
  chapter: Chapter;
  level?: number;
  onNavigate: () => void;
}

const ChapterItem = ({
  chapter,
  level = 0,
  onNavigate,
}: ChapterItemProps) => {
  const [open, setOpen] = React.useState(false);

  const hasChildren =
    Boolean(chapter.children && chapter.children.length > 0);

  const handleClick = () => {
    if (hasChildren) {
      setOpen((previous) => !previous);
    }
  };

  return (
    <>
      <ListItemButton
        component={hasChildren ? "div" : RouterLink}
        onClick={hasChildren ? handleClick : onNavigate}
        {...(!hasChildren && {
          to: chapter.link,
        })}
        sx={{
          pl: 2 + level * 2,
        }}
      >
        <ListItemText
          primary={`${chapter.number}. ${chapter.name}`}
          secondary={chapter.description}
        />

        {hasChildren &&
          (open ? <ExpandLess /> : <ExpandMore />)}
      </ListItemButton>

      {hasChildren && (
        <Collapse in={open} timeout="auto" unmountOnExit>
          <List component="div" disablePadding>
            {chapter.children?.map((child) => (
              <ChapterItem
                key={child.link}
                chapter={child}
                level={level + 1}
                onNavigate={onNavigate}
              />
            ))}
          </List>
        </Collapse>
      )}
    </>
  );
};

const HeaderPage = () => {
  const [auth] = React.useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  const [anchorEl, setAnchorEl] =
    React.useState<null | HTMLElement>(null);
  const [intelligenceOpen, setIntelligenceOpen] = React.useState(false);

  const [drawerOpen, setDrawerOpen] =
    React.useState(false);

  const [intelligenceInitialTab, setIntelligenceInitialTab] =
    React.useState(0);
  const [apiKeyDialogOpen, setApiKeyDialogOpen] = React.useState(false);
  const [apiKeyValue, setApiKeyValue] = React.useState("");
  const [apiKeySaving, setApiKeySaving] = React.useState(false);
  const [apiKeyMessage, setApiKeyMessage] = React.useState("");
  const [refreshCommandCopied, setRefreshCommandCopied] = React.useState(false);
  const [contextGuidanceEnabled, setContextGuidanceEnabled] =
    React.useState(() => localStorage.getItem("prml-context-guidance") === "true");

  const saveApiKey = async () => {
    setApiKeySaving(true);
    setApiKeyMessage("");
    try {
      const payload = {
        gemini_api_key: apiKeyValue,
        google_api_key: apiKeyValue,
      };
      const response = await fetch("/api/system/configuration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save configuration.");
      setApiKeyMessage(result.database_restart_required
        ? "Saved. Neo4j credentials may require container/user migration."
        : "Saved and active for this backend process. Run scripts/refresh-api-key.sh for a container environment refresh.");
      setApiKeyValue("");
      setRefreshCommandCopied(false);
    } catch (error) {
      setApiKeyMessage(error instanceof Error ? error.message : "Could not save API key.");
    } finally {
      setApiKeySaving(false);
    }
  };

  const copyRefreshCommand = async () => {
    const command = "./scripts/refresh-api-key.sh";
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(command);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = command;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand("copy");
        textarea.remove();
        if (!copied) throw new Error("Copy command failed.");
      }
      setRefreshCommandCopied(true);
    } catch {
      setRefreshCommandCopied(false);
    }
  };

  React.useEffect(() => {
    localStorage.setItem("prml-context-guidance", String(contextGuidanceEnabled));
  }, [contextGuidanceEnabled]);

  React.useEffect(() => {
    if (contextGuidanceEnabled) {
      setIntelligenceInitialTab(5);
      setIntelligenceOpen(true);
    }
  }, [location.pathname, contextGuidanceEnabled]);

  const handleMenu = (
    event: React.MouseEvent<HTMLElement>
  ) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const toggleDrawer = (open: boolean) => () => {
    setDrawerOpen(open);
  };

  const pageContext =
    pageContextLabels.find(([pattern]) => pattern.test(location.pathname))?.[1]
    || "Repository workflow";

  return (
    <>
      {/* Top navigation */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          borderBottom: "1px solid",
          borderColor: "rgba(255,255,255,0.16)",
          background: "linear-gradient(90deg, rgba(30,41,59,0.96), rgba(67,56,202,0.94))",
          backdropFilter: "blur(18px)",
        }}
      >
        <Toolbar>
          <IconButton
            size="large"
            edge="start"
            color="inherit"
            aria-label="open navigation"
            onClick={toggleDrawer(true)}
            sx={{ mr: 2 }}
          >
            <MenuIcon />
          </IconButton>

          <Typography
            variant="h6"
            component="div"
            sx={{ flexGrow: 1 }}
            role="button"
            tabIndex={0}
            onClick={() => {
              window.location.href = "/";
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") window.location.href = "/";
            }}
          >
            <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>
              Bishop Pattern Recognition
            </Box>
            <Box component="span" sx={{ display: { xs: "inline", md: "none" } }}>
              PRML
            </Box>
          </Typography>

          <IconButton
            size="large"
            aria-label="Open learning studio"
            color="inherit"
            onClick={() => {
              window.location.href = "/learn";
            }}
            sx={{ mr: 0.5 }}
          >
            <AutoStories />
          </IconButton>

          <IconButton
            size="large"
            aria-label="Open Bishop tutor"
            color="inherit"
            onClick={() => {
              setIntelligenceInitialTab(4);
              setIntelligenceOpen(true);
            }}
            sx={{ mr: 0.5 }}
          >
            <PsychologyIcon />
          </IconButton>
          <Tooltip title="Repository intelligence">
            <IconButton
              size="large"
              aria-label="Open repository intelligence"
              color="inherit"
              onClick={() => {
                setIntelligenceInitialTab(0);
                setIntelligenceOpen(true);
              }}
              sx={{ mr: 0.5 }}
            >
              <IntelligenceIcon />
            </IconButton>
          </Tooltip>
          {/* Account menu */}
               <IconButton
                        
                size="large"
                aria-label="account of current user"
                aria-controls="menu-appbar"
                aria-haspopup="true"
                color="inherit"
                onClick={() => {
                  window.location.href = "/videos";
                }}
              >
          <PersonalVideo  aria-label="Tutorials" />
            </IconButton>
          {auth && (
            <div>
              <IconButton
                size="large"
                aria-label="account of current user"
                aria-controls="menu-appbar"
                aria-haspopup="true"
                onClick={handleMenu}
                color="inherit"
              >
                <AccountCircle />
              </IconButton>

              <Menu
                id="menu-appbar"
                anchorEl={anchorEl}
                anchorOrigin={{
                  vertical: "top",
                  horizontal: "right",
                }}
                keepMounted
                transformOrigin={{
                  vertical: "top",
                  horizontal: "right",
                }}
                open={Boolean(anchorEl)}
                onClose={handleClose}
              >
                <MenuItem onClick={handleClose}>
                  Profile
                </MenuItem>

                <MenuItem onClick={handleClose}>
                  My account
                </MenuItem>
                <MenuItem disableRipple sx={{ cursor: "default" }}>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={contextGuidanceEnabled}
                        onChange={(event) => setContextGuidanceEnabled(event.target.checked)}
                      />
                    }
                    label="Context guidance"
                  />
                </MenuItem>
                <MenuItem
                  onClick={() => {
                    handleClose();
                    setApiKeyDialogOpen(true);
                  }}
                >
                  API key settings
                </MenuItem>
              </Menu>
            </div>
          )}
        </Toolbar>
      </AppBar>

      {/* Side navigation */}
      <Drawer
        anchor="left"
        open={drawerOpen}
        onClose={toggleDrawer(false)}
        slotProps={{
          paper: {
            sx: {
              width: drawerWidth,
              background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
              borderRight: "1px solid",
              borderColor: "divider",
            },
          },
        }}
      >
        <Box
          sx={{ width: drawerWidth, height: "100%" }}
          component="nav"
          aria-label="chapter navigation"
        >
          <Box sx={{ px: 2.5, pt: 2.5, pb: 2, background: "linear-gradient(135deg,#eef2ff,#ecfeff)" }}>
            <Typography variant="overline" color="primary" sx={{ fontWeight: 800 }}>
              Learning workspace
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.25 }}>
              PRML Chapters
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Explore models, foundations, and experiments.
            </Typography>
          </Box>

          <List sx={{ px: 1.25, pb: 2 }}>
            <ListItemButton
              component={RouterLink}
              to="/graphical-models"
              onClick={() => setDrawerOpen(false)}
              sx={{ borderRadius: 2.5, mb: 0.75, py: 1.25 }}
            >
              <ListItemText
                primary="Graphical Models Studio"
                secondary="Bayesian networks and factor graphs"
              />
            </ListItemButton>
            <ListItemButton
              component={RouterLink}
              to="/linear-models"
              onClick={() => setDrawerOpen(false)}
              sx={{ borderRadius: 2.5, mb: 0.75, py: 1.25 }}
            >
              <ListItemText
                primary="Linear Models Studio"
                secondary="Regression and classification"
              />
            </ListItemButton>
            <ListItemButton
              component={RouterLink}
              to="/kernel-methods"
              onClick={() => setDrawerOpen(false)}
              sx={{ borderRadius: 2.5, mb: 0.75, py: 1.25 }}
            >
              <ListItemText
                primary="Kernel Methods Studio"
                secondary="SVM, kernel ridge, Gaussian processes"
              />
            </ListItemButton>
            {Chapters.map((chapter) => (
              <ChapterItem
                key={chapter.number}
                chapter={chapter}
                onNavigate={() => setDrawerOpen(false)}
              />
            ))}
          </List>
        </Box>
      </Drawer>
      <IntelligenceWorkspace
        open={intelligenceOpen}
        onClose={() => setIntelligenceOpen(false)}
        context={pageContext}
        path={location.pathname}
        navigate={navigate}
        initialTab={intelligenceInitialTab}
        contextGuidanceEnabled={contextGuidanceEnabled}
      />
      <Dialog open={apiKeyDialogOpen} onClose={() => setApiKeyDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Gemini / Google API key</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            type="password"
            label="API key"
            value={apiKeyValue}
            onChange={(event) => setApiKeyValue(event.target.value)}
            sx={{ mt: 1 }}
            helperText="Saved to both GEMINI_API_KEY and GOOGLE_API_KEY."
          />
          {apiKeyMessage && (
            <Alert severity={apiKeyMessage.startsWith("Could") || apiKeyMessage.includes("Could") ? "error" : "success"} sx={{ mt: 2 }}>
              {apiKeyMessage}
            </Alert>
          )}
          {apiKeyMessage && apiKeyMessage.startsWith("Saved") && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary">
                Run this command in the repository root for a container environment refresh:
              </Typography>
              <Box
                sx={{
                  mt: 0.75,
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  p: 1,
                  borderRadius: 2,
                  bgcolor: "grey.100",
                }}
              >
                <Typography component="code" sx={{ flex: 1, overflowWrap: "anywhere" }}>
                  ./scripts/refresh-api-key.sh
                </Typography>
                <Button size="small" variant="outlined" onClick={copyRefreshCommand}>
                  {refreshCommandCopied ? "Copied" : "Copy"}
                </Button>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApiKeyDialogOpen(false)}>Close</Button>
          <Button variant="contained" disabled={apiKeySaving || !apiKeyValue.trim()} onClick={saveApiKey}>
            {apiKeySaving ? "Saving..." : "Save credentials"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default HeaderPage;
