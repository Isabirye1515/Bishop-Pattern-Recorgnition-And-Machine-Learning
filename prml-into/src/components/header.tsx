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
      />
    </>
  );
};

export default HeaderPage;
