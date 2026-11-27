/**
 * Safe placeholder for Facebook publishing.
 * Never put a Facebook Page Access Token in the browser or commit it to GitHub.
 * Implement this route on a trusted server after configuring Meta app permissions,
 * Page access token storage, and the required Graph API publishing flow.
 */
import express from "express";
const app = express();
app.use(express.json({ limit: "25mb" }));

app.post("/api/facebook/publish", async (_req, res) => {
  res.status(501).json({
    ok: false,
    message: "Facebook publishing is not configured yet. See README.md for the secure integration steps."
  });
});

const port = process.env.PORT || 8787;
app.listen(port, () => console.log(`OSN publishing API placeholder listening on ${port}`));
