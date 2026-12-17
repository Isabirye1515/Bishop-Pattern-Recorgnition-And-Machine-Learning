import { Link } from "react-router-dom";
import { Box, Button, Grid, Paper, Typography } from "@mui/material";

export default function LinearModelsLanding() {
  return (
    <Box sx={{ p: 3, pt: 10, maxWidth: 1100, mx: "auto" }}>
      <Typography variant="h3" gutterBottom>Linear Models Studio</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Learn how linear models turn features into predictions, then train, inspect,
        evaluate, export, and test models built with NumPy.
      </Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3, height: "100%" }}>
            <Typography variant="h5" gutterBottom>Linear regression</Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Predict one or more continuous targets. Explore least squares,
              gradient descent, polynomial bases, ridge regularization, and Bayesian
              predictive uncertainty.
            </Typography>
            <Button component={Link} to="/linear-models/regression" variant="contained">
              Open regression studio
            </Button>
          </Paper>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3, height: "100%" }}>
            <Typography variant="h5" gutterBottom>Linear classification</Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Explore binary logistic regression and multiclass softmax,
              probabilities, cross-entropy, regularization, and confusion matrices.
            </Typography>
            <Button component={Link} to="/linear-models/classification" variant="contained">
              Open classification studio
            </Button>
          </Paper>
        </Grid>
      </Grid>
      <Button component={Link} to="/linear-models/test" sx={{ mt: 2 }}>
        Test exported linear models
      </Button>
    </Box>
  );
}
