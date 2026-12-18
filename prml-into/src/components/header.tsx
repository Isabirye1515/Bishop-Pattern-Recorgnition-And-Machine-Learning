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
import TutorChat from "./TutorChat";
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

  const [tutorOpen, setTutorOpen] =
    React.useState(false);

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
      <AppBar position="fixed">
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
            Bishop Pattern Recognition And Machine Learning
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
            onClick={() => setTutorOpen(true)}
            sx={{ mr: 0.5 }}
          >
            <PsychologyIcon />
          </IconButton>
          <Tooltip title="Repository intelligence">
            <IconButton
              size="large"
              aria-label="Open repository intelligence"
              color="inherit"
              onClick={() => setIntelligenceOpen(true)}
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
      >
        <Box
          sx={{ width: drawerWidth }}
          component="nav"
          aria-label="chapter navigation"
        >
          <Toolbar>
            <Typography variant="h6">
              PRML Chapters
            </Typography>
          </Toolbar>

          <List>
            <ListItemButton
              component={RouterLink}
              to="/graphical-models"
              onClick={() => setDrawerOpen(false)}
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
      <TutorChat
        open={tutorOpen}
        onClose={() => setTutorOpen(false)}
        concept="likelihood"
      />
      <IntelligenceWorkspace
        open={intelligenceOpen}
        onClose={() => setIntelligenceOpen(false)}
        context={pageContext}
        path={location.pathname}
        navigate={navigate}
      />
    </>
  );
};

export default HeaderPage;
