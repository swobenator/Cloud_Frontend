import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "./api";
import "./Dashboard.css";

function getLeaderboardEntries(data) {
  if (Array.isArray(data)) return data;

  return (
    data?.leaderboard ??
    data?.entries ??
    data?.results ??
    []
  );
}

function formatTime(value) {
  return value == null ? "—" : `${Math.round(value)} ms`;
}

function formatDate(value) {
  if (!value) return "—";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString();
}

function Dashboard({ token }) {
  const [stats, setStats] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [leaderboardError, setLeaderboardError] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    setLeaderboardError("");

    const [statsResult, leaderboardResult] = await Promise.allSettled([
      apiRequest("/api/dashboard", { token }),
      apiRequest("/api/leaderboard", { token })
    ]);

    if (statsResult.status === "fulfilled") {
      setStats(statsResult.value);
    } else {
      setError(statsResult.reason.message);
    }

    if (leaderboardResult.status === "fulfilled") {
      setLeaderboard(getLeaderboardEntries(leaderboardResult.value));
    } else {
      setLeaderboardError(leaderboardResult.reason.message);
    }

    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const attempts = Array.isArray(stats?.recent_attempts)
    ? stats.recent_attempts
    : [];

  // The API returns recent attempts newest first.
  // Reverse them so the chart reads from oldest to newest.
  const chartAttempts = [...attempts].reverse();

  const chartMaximum = Math.max(
    1,
    ...chartAttempts.map((attempt) => attempt.reaction_time_ms || 0)
  );

  return (
    <section className="dashboard">
      <header className="dashboard-header">
        <div>
          <span className="eyebrow">REACTIONLAB ANALYTICS</span>
          <h1>Your performance</h1>
          <p>Review your reaction times and track your progress.</p>
        </div>

        <button
          type="button"
          className="btn btn-outline-primary"
          onClick={loadDashboard}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error && (
        <div className="alert alert-danger" role="alert">
          Could not load dashboard statistics: {error}
        </div>
      )}

      <div className="dashboard-stat-grid">
        <article className="dashboard-stat-card">
          <span>Total attempts</span>
          <strong>
            {loading ? "..." : stats?.total_attempts ?? 0}
          </strong>
          <small>Recorded reaction tests</small>
        </article>

        <article className="dashboard-stat-card">
          <span>Personal best</span>
          <strong>
            {loading
              ? "..."
              : formatTime(stats?.best_reaction_time_ms)}
          </strong>
          <small>Your fastest reaction</small>
        </article>

        <article className="dashboard-stat-card">
          <span>Average reaction</span>
          <strong>
            {loading
              ? "..."
              : formatTime(stats?.average_reaction_time_ms)}
          </strong>
          <small>Across all your attempts</small>
        </article>
      </div>

      <div className="dashboard-content-grid">
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h2>Recent performance</h2>
              <p>Your latest reaction-time measurements.</p>
            </div>
          </div>

          {loading ? (
            <p className="dashboard-empty">Loading performance...</p>
          ) : chartAttempts.length === 0 ? (
            <p className="dashboard-empty">
              Complete a reaction test to see your performance here.
            </p>
          ) : (
            <div className="performance-chart">
              {chartAttempts.map((attempt, index) => {
                const value = Number(attempt.reaction_time_ms) || 0;
                const height = Math.max(
                  8,
                  (value / chartMaximum) * 100
                );

                return (
                  <div
                    className="performance-chart-column"
                    key={attempt.id ?? index}
                    title={`${value} ms`}
                  >
                    <strong>{value} ms</strong>

                    <div className="performance-chart-track">
                      <div
                        className="performance-chart-bar"
                        style={{ height: `${height}%` }}
                      />
                    </div>

                    <small>
                      {attempt.created_at
                        ? new Date(attempt.created_at).toLocaleDateString()
                        : `Attempt ${index + 1}`}
                    </small>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <div>
              <h2>Recent attempts</h2>
              <p>Your latest saved results.</p>
            </div>
          </div>

          {loading ? (
            <p className="dashboard-empty">Loading attempts...</p>
          ) : attempts.length === 0 ? (
            <p className="dashboard-empty">No attempts recorded yet.</p>
          ) : (
            <div className="dashboard-table-wrapper">
              <table className="table dashboard-table">
                <thead>
                  <tr>
                    <th>Reaction time</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {attempts.map((attempt, index) => (
                    <tr key={attempt.id ?? index}>
                      <td>
                        <strong>
                          {formatTime(attempt.reaction_time_ms)}
                        </strong>
                      </td>
                      <td>{formatDate(attempt.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="dashboard-panel leaderboard-panel">
        <div className="dashboard-panel-heading">
          <div>
            <h2>Global leaderboard</h2>
            <p>Compare your best reaction time with other players.</p>
          </div>
        </div>

        {leaderboardError ? (
          <div className="alert alert-warning" role="alert">
            Could not load the leaderboard: {leaderboardError}
          </div>
        ) : loading ? (
          <p className="dashboard-empty">Loading leaderboard...</p>
        ) : leaderboard.length === 0 ? (
          <p className="dashboard-empty">
            No leaderboard results are available yet.
          </p>
        ) : (
          <div className="dashboard-table-wrapper">
            <table className="table dashboard-table">
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Player</th>
                  <th>Personal best</th>
                </tr>
              </thead>

              <tbody>
                {leaderboard.map((entry, index) => {
                  const username =
                    entry.username ??
                    entry.user_name ??
                    entry.name ??
                    entry.user?.username ??
                    "Player";

                  const bestTime =
                    entry.best_reaction_time_ms ??
                    entry.best_time_ms ??
                    entry.reaction_time_ms ??
                    null;

                  return (
                    <tr key={entry.user_id ?? entry.id ?? username}>
                      <td>#{index + 1}</td>
                      <td>{username}</td>
                      <td>
                        <strong>{formatTime(bestTime)}</strong>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}

export default Dashboard;