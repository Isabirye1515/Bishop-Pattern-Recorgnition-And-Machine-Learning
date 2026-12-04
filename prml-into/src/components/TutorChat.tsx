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
}

const conceptAnswers: Record<string, { keywords: string[]; answer: string; followUp: string }> = {
  likelihood: {
    keywords: ["likelihood", "maximum", "mle", "mean", "variance"],
    answer:
      "For independent observations, Bishop writes the likelihood as $$p(\\mathbf{x}\\mid\\boldsymbol{\\theta})=\\prod_{n=1}^{N}p(x_n\\mid\\boldsymbol{\\theta})$$. Maximum likelihood chooses $\\boldsymbol{\\theta}_{\\mathrm{ML}}$ that maximizes this product, usually by maximizing its logarithm.",
    followUp:
      "For a Gaussian, what quantities are obtained by differentiating the log likelihood with respect to $\\mu$ and $\\sigma^2$?",
  },
  gaussian: {
    keywords: ["gaussian", "normal", "mean", "variance", "covariance"],
    answer:
      "The univariate Gaussian is $$\\mathcal{N}(x\\mid\\mu,\\sigma^2)=\\frac{1}{(2\\pi\\sigma^2)^{1/2}}\\exp\\left\\{-\\frac{(x-\\mu)^2}{2\\sigma^2}\\right\\}$$. Its mean is $\\mu$ and its variance is $\\sigma^2$. In the multivariate case, Bishop replaces $\\sigma^2$ by covariance matrix $\\boldsymbol{\\Sigma}$.",
    followUp:
      "What happens to the Gaussian curve when $\\mu$ moves without changing $\\sigma^2$?",
  },
  bayes: {
    keywords: ["bayes", "prior", "posterior", "bayesian", "evidence"],
    answer:
      "Bishop expresses the Bayesian update as $$p(\\mathbf{w}\\mid\\mathbf{t})=\\frac{p(\\mathbf{t}\\mid\\mathbf{w})p(\\mathbf{w})}{p(\\mathbf{t})}$$. The prior is updated using the likelihood to produce the posterior; the denominator is the marginal likelihood.",
    followUp:
      "Which term represents existing belief before observing the training targets?",
  },
  polynomial: {
    keywords: ["polynomial", "curve", "regression", "basis", "least squares"],
    answer:
      "Bishop's polynomial model is $$y(x,\\mathbf{w})=w_0+w_1x+w_2x^2+\\cdots+w_Mx^M$$. Chapter 1 uses this curve-fitting setting to introduce over-fitting and the bias-variance tradeoff.",
    followUp:
      "Why does a larger polynomial degree not guarantee better predictive performance?",
  },
};

function splitMessage(text: string) {
  const parts = text.split(/(\$\$[^$]+\$\$|\$[^$]+\$)/g).filter(Boolean);
  return parts;
}

export default function TutorChat({
  open,
  onClose,
  concept = "likelihood",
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

  const send = () => {
    const question = draft.trim();
    if (!question) return;

    setMessages((current) => [...current, { role: "learner", text: question }]);
    setDraft("");
    setSending(true);

    const lower = question.toLowerCase();
    const entry =
      Object.values(conceptAnswers).find((item) =>
        item.keywords.some((keyword) => lower.includes(keyword)),
      ) ??
      conceptAnswers[concept] ??
      conceptAnswers.likelihood;

    window.setTimeout(() => {
      setMessages((current) => [
        ...current,
        { role: "tutor", text: `${entry.answer}\n\n**Guiding question:** ${entry.followUp}` },
      ]);
      setSending(false);
    }, 350);
  };

  if (!open) return null;

  return (
    <Box
      component="aside"
      sx={{
        position: "fixed",
        zIndex: 1300,
        right: 18,
        bottom: 18,
        width: { xs: "calc(100% - 36px)", sm: 420 },
        height: "min(680px, calc(100vh - 36px))",
        bgcolor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 3,
        boxShadow: 12,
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
        <IconButton aria-label="Close tutor" onClick={onClose}>
          <CloseIcon />
        </IconButton>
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
            <Typography variant="caption">Connecting the explanation...</Typography>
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
