import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "./api";
import "./ReactionGame.css";

function ReactionGame({ token, username }) {
  const [phase, setPhase] = useState("ready");
  const [reactionTime, setReactionTime] = useState(null);
  const [best, setBest] = useState(null);
  const [history, setHistory] = useState([]);

  const [saved, setSaved] = useState(false);
  const [loadingStats, setLoadingStats] = useState(true);
  const [error, setError] = useState("");
  const [statsError, setStatsError] = useState("");

  const timeoutRef = useRef(null);
  const startTimeRef = useRef(null);

  const refreshStats = useCallback(async () => {
    const [bestResult, historyResult] = await Promise.all([
      apiRequest("/api/reactions/best", { token }),
      apiRequest("/api/reactions/me?limit=5", { token })
    ]);

    setBest(bestResult.best_reaction_time_ms ?? null);
    setHistory(Array.isArray(historyResult) ? historyResult : []);
  }, [token]);

  useEffect(() => {
    refreshStats()
      .catch((err) => setStatsError(err.message))
      .finally(() => setLoadingStats(false));

    return () => {
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }
    };
  }, [refreshStats]);

  function startRound() {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
    }

    setError("");
    setStatsError("");
    setReactionTime(null);
    setSaved(false);
    startTimeRef.current = null;
    setPhase("waiting");

    //random delay between 1.5 and 4 seconds.
    const delay = Math.floor(Math.random() * 2500) + 1500;

    timeoutRef.current = window.setTimeout(() => {
      startTimeRef.current = performance.now();
      setPhase("active");
    }, delay);
  }

  async function handleArenaClick() {
    if (phase === "ready" || phase === "result" || phase === "falseStart") {
      startRound();
      return;
    }

    if (phase === "waiting") {
      //if the player clicked before the target appeared.
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }

      startTimeRef.current = null;
      setPhase("falseStart");
      setError("Too early! Wait until the green target appears.");
      return;
    }

    if (phase !== "active" || startTimeRef.current === null) {
      return;
    }

    const elapsed = Math.round(
      performance.now() - startTimeRef.current
    );

    startTimeRef.current = null;
    setReactionTime(elapsed);
    setPhase("saving");
    setError("");

    try {
      await apiRequest("/api/reactions", {
        method: "POST",
        body: {
          reaction_time_ms: elapsed
        },
        token
      });

      setSaved(true);
      setPhase("result");

      try {
        await refreshStats();
      } catch {
        setStatsError(
          "Your result was saved, but the latest statistics could not be refreshed."
        );
      }
    } catch (err) {
      setPhase("result");
      setError(
        `Your reaction time was ${elapsed} ms, but it could not be saved: ${err.message}`
      );
    }
  }

  function formatDate(value) {
    if (!value) return "Saved attempt";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Saved attempt"
      : date.toLocaleString();
  }

  let arenaTitle = "START TEST";
  let arenaDescription = "Click to begin a round.";

  if (phase === "waiting") {
    arenaTitle = "WAIT FOR GREEN";
    arenaDescription = "Do not click until the target changes.";
  } else if (phase === "active") {
    arenaTitle = "CLICK NOW!";
    arenaDescription = "React as quickly as you can!";
  } else if (phase === "saving") {
    arenaTitle = "SAVING RESULT...";
    arenaDescription = "Recording your reaction time.";
  } else if (phase === "result") {
    arenaTitle = "PLAY AGAIN";
    arenaDescription = "Click to start another round.";
  } else if (phase === "falseStart") {
    arenaTitle = "TRY AGAIN";
    arenaDescription = "Wait for the target to appear.";
  }

  return (
    <section className="reaction-game">
      <header className="reaction-game-header">
        <span className="eyebrow">REACTIONLAB</span>

        <h1>
          Ready, {username}?
        </h1>

        <p>
          Test your reflexes and improve your reaction time.
        </p>
      </header>

      <div className="reaction-game-layout">
        <div className="reaction-game-panel">
          <div className="game-panel-heading">
            <div>
              <h2>Reaction test</h2>
              <p>Click when the area turns green.</p>
            </div>

            <span className="round-indicator">
              {phase === "active" ? "React!" : "Ready"}
            </span>
          </div>

          <button
            type="button"
            className={`reaction-arena ${phase}`}
            onClick={handleArenaClick}
            disabled={phase === "saving"}
            aria-label={arenaTitle}
          >
            <span className="arena-title">
              {arenaTitle}
            </span>

            <span className="arena-description">
              {arenaDescription}
            </span>
          </button>

          {reactionTime !== null && (
            <div className="reaction-result" aria-live="polite">
              <span>Your reaction time</span>

              <strong>{reactionTime} ms</strong>

              <small>
                {saved
                  ? "Result saved successfully."
                  : "This result has not been saved."}
              </small>
            </div>
          )}

          {error && (
            <div className="alert alert-warning mt-3" role="alert">
              {error}
            </div>
          )}
        </div>

        <aside className="reaction-game-panel performance-panel">
          <h2>Your performance</h2>
          <p>Track your progress over time.</p>

          <div className="performance-best">
            <span>Personal best</span>

            <strong>
              {loadingStats
                ? "..."
                : best !== null
                  ? `${best} ms`
                  : "--"}
            </strong>
          </div>

          <div className="performance-history">
            <h3>Recent attempts</h3>

            {loadingStats ? (
              <p>Loading results...</p>
            ) : history.length === 0 ? (
              <p className="empty-history">
                No attempts yet. Complete your first reaction test!
              </p>
            ) : (
              <ul>
                {history.map((attempt) => (
                  <li key={attempt.id}>
                    <div>
                      <strong>
                        {attempt.reaction_time_ms} ms
                      </strong>

                      <small>
                        {formatDate(attempt.created_at)}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {statsError && (
            <p className="stats-error" role="alert">
              {statsError}
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}

export default ReactionGame;