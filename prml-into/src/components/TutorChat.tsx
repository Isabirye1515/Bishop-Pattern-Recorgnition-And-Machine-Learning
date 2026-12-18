import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
import Equation from "./Equation";

type ChatMessage = {
  role: "tutor" | "learner";
  text: string;
};

interface TutorChatProps {
  open: boolean;
  onClose: () => void;
  concept?: string;
  studioContext?: string;
  embedded?: boolean;
}

function splitMessage(text: string) {
  const parts = text.split(/(\$\$[^$]+\$\$|\$[^$]+\$)/g).filter(Boolean);
  return parts;
}

export default function TutorChat({
  open,
  onClose,
  concept = "likelihood",
  studioContext = "",
  embedded = false,
}: TutorChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "tutor",
      text:
        "Welcome to the PRML learning companion. I will keep explanations grounded in Bishop's notation and chapter structure.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const question = draft.trim();
    if (!question || sending) return;

    setMessages((current) => [...current, { role: "learner", text: question }]);
    setDraft("");
    setSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: question,
          concept,
          studio_context: studioContext,
          history: messages.slice(1).slice(-20).map((message) => ({
            role: message.role === "learner" ? "user" : "model",
            text: message.text,
          })),
        }),
      });
      const result: { answer?: unknown; error?: unknown } = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof result.error === "string" ? result.error : "The tutor request failed.",
        );
      }
      const answer = result.answer;
      if (typeof answer !== "string" || !answer.trim()) {
        throw new Error("The tutor returned an empty response.");
      }
      setMessages((current) => [
        ...current,
        { role: "tutor", text: answer },
      ]);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Please try again.";
      setMessages((current) => [
        ...current,
        { role: "tutor", text: `I couldn't get an answer: ${detail}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  return (
    <Box
      component="aside"
      sx={{
        position: embedded ? "relative" : "fixed",
        zIndex: embedded ? "auto" : 1300,
        right: embedded ? "auto" : 18,
        bottom: embedded ? "auto" : 18,
        width: embedded ? "100%" : { xs: "calc(100% - 36px)", sm: 420 },
        height: embedded ? "100%" : "min(680px, calc(100vh - 36px))",
        bgcolor: "background.paper",
        border: embedded ? 0 : "1px solid",
        borderColor: embedded ? "transparent" : "divider",
        borderRadius: embedded ? 0 : 3,
        boxShadow: embedded ? "none" : 12,
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", px: 2, py: 1.25 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
            Bishop Tutor
          </Typography>
          <Typography variant="caption" color="text.secondary">
            PRML-grounded explanations
          </Typography>
        </Box>
        {!embedded && (
          <IconButton aria-label="Close tutor" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        )}
      </Box>
      <Divider />

      <Box sx={{ p: 2, display: "flex", gap: 1, overflowX: "auto" }}>
        {["Likelihood", "Gaussian", "Bayes", "Polynomial"].map((label) => (
          <Chip
            key={label}
            label={label}
            size="small"
            onClick={() => setDraft((value) => `${value} ${label.toLowerCase()}`.trim())}
          />
        ))}
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", px: 2, pb: 2 }}>
        {messages.map((message, index) => (
          <Box
            key={`${message.role}-${index}`}
            sx={{
              ml: message.role === "learner" ? 5 : 0,
              mr: message.role === "tutor" ? 2 : 0,
              mb: 1.5,
              p: 1.5,
              borderRadius: 2,
              bgcolor: message.role === "learner" ? "primary.main" : "grey.100",
              color: message.role === "learner" ? "primary.contrastText" : "text.primary",
            }}
          >
            {splitMessage(message.text).map((part, partIndex) =>
              part.startsWith("$$") ? (
                <Equation key={partIndex} latex={part.slice(2, -2)} block />
              ) : part.startsWith("$") ? (
                <Equation key={partIndex} latex={part.slice(1, -1)} />
              ) : (
                <Typography
                  key={partIndex}
                  component="span"
                  variant="body2"
                  sx={{ whiteSpace: "pre-wrap" }}
                >
                  {part.replace(/\*\*/g, "")}
                </Typography>
              ),
            )}
          </Box>
        ))}
        {sending && (
          <Box sx={{ display: "flex", gap: 1, alignItems: "center", px: 1 }}>
            <CircularProgress size={16} />
            <Typography variant="caption">Asking Gemini...</Typography>
          </Box>
        )}
        <div ref={endRef} />
      </Box>

      <Divider />
      <Box sx={{ display: "flex", gap: 1, p: 1.5 }}>
        <TextField
          fullWidth
          size="small"
          value={draft}
          placeholder="Ask a Bishop PRML question"
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
              send();
            }
          }}
        />
        <Button variant="contained" aria-label="Send" onClick={send} disabled={sending}>
          <SendIcon />
        </Button>
      </Box>
    </Box>
  );
}
