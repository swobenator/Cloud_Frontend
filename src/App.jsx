import ReactionGame from "./ReactionGame";
import { useEffect, useState } from "react";
import { apiRequest } from "./api";
import Dashboard from "./Dashboard";
import "./App.css";

const emptyForm = {
  username: "",
  email: "",
  identifier: "",
  password: ""
};

function App() {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState(emptyForm);

  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);

  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [activeView, setActiveView] = useState("game");

  //restore an existing login session
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      const savedToken = sessionStorage.getItem("reactionlab_token");

      if (!savedToken) {
        setCheckingSession(false);
        return;
      }

      try {
        const profile = await apiRequest("/api/users/me", {
          token: savedToken
        });

        if (active) {
          setToken(savedToken);
          setUser(profile);
        }
      } catch {
        sessionStorage.removeItem("reactionlab_token");
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    restoreSession();

    return () => {
      active = false;
    };
  }, []);

  function updateField(event) {
    const { name, value } = event.target;

    setForm(previous => ({
      ...previous,
      [name]: value
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");
    setLoading(true);

    try {
      let authenticatedToken;

      if (mode === "register") {
        await apiRequest("/api/auth/register", {
          method: "POST",
          body: {
            username: form.username.trim(),
            email: form.email.trim().toLowerCase(),
            password: form.password
          }
        });

        setMessage("Account created successfully. Signing you in...");

        //automatically log in after registration
        const loginResult = await apiRequest("/api/auth/login", {
          method: "POST",
          body: {
            identifier: form.email.trim().toLowerCase(),
            password: form.password
          }
        });

        authenticatedToken = loginResult.access_token;
      } else {
        const loginResult = await apiRequest("/api/auth/login", {
          method: "POST",
          body: {
            identifier: form.identifier.trim(),
            password: form.password
          }
        });

        authenticatedToken = loginResult.access_token;
      }

      //store JWT for the current browser session
      sessionStorage.setItem(
        "reactionlab_token",
        authenticatedToken
      );

      //retrieve authenticated user profile
      const profile = await apiRequest("/api/users/me", {
        token: authenticatedToken
      });

      setToken(authenticatedToken);
      setUser(profile);
      setForm(emptyForm);
      setMessage("");
    } catch (err) {
      sessionStorage.removeItem("reactionlab_token");
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    sessionStorage.removeItem("reactionlab_token");

    setToken("");
    setUser(null);
    setForm(emptyForm);
    setMode("login");
    setError("");
    setMessage("");
    setActiveView("game");
  }

  if (checkingSession) {
    return (
      <div className="loading-screen">
        <div className="spinner-border text-light" role="status" />
        <p>Loading ReactionLab...</p>
      </div>
    );
  }

  return (
    <div className="app-shell">

      <nav className="navbar navbar-expand-lg app-navbar">
        <div className="container">
          <a className="navbar-brand fw-bold" href="/">
            <span className="brand-icon">R</span>
            ReactionLab
          </a>

          {user && (
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className={`btn btn-sm ${activeView === "game"
                  ? "btn-light text-primary"
                  : "btn-outline-light"
                  }`}
                onClick={() => setActiveView("game")}
              >
                Play
              </button>

              <button
                type="button"
                className={`btn btn-sm ${activeView === "dashboard"
                  ? "btn-light text-primary"
                  : "btn-outline-light"
                  }`}
                onClick={() => setActiveView("dashboard")}
              >
                Dashboard
              </button>

              <button
                type="button"
                className="btn btn-outline-light btn-sm"
                onClick={logout}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </nav>

      <main className="container main-content">

        {!user ? (
          <div className="auth-layout">

            <section className="auth-intro">
              <span className="eyebrow">
                TEST YOUR REFLEXES
              </span>

              <h1>
                How fast are
                <br />
                <span>your reactions?</span>
              </h1>

              <p>
                Challenge your reflexes, track your
                performance and compete with players
                around the world.
              </p>

              <div className="feature-points">
                <div>
                  <span className="feature-dot" />
                  Measure reaction times in milliseconds
                </div>

                <div>
                  <span className="feature-dot" />
                  Track your personal best
                </div>

                <div>
                  <span className="feature-dot" />
                  Compete on the global leaderboard
                </div>
              </div>
            </section>

            <section className="auth-card">

              <div className="auth-heading">
                <h2>
                  {mode === "login"
                    ? "Welcome back"
                    : "Create your account"}
                </h2>

                <p>
                  {mode === "login"
                    ? "Sign in to continue to ReactionLab."
                    : "Join ReactionLab and start tracking your reflexes."}
                </p>
              </div>

              <div className="auth-tabs">
                <button
                  className={mode === "login" ? "active" : ""}
                  onClick={() => {
                    setMode("login");
                    setError("");
                    setMessage("");
                    setForm(emptyForm);
                  }}
                >
                  Sign in
                </button>

                <button
                  className={mode === "register" ? "active" : ""}
                  onClick={() => {
                    setMode("register");
                    setError("");
                    setMessage("");
                    setForm(emptyForm);
                  }}
                >
                  Register
                </button>
              </div>

              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}

              {message && (
                <div className="alert alert-success" role="status">
                  {message}
                </div>
              )}

              <form onSubmit={handleSubmit}>

                {mode === "register" && (
                  <>
                    <div className="mb-3">
                      <label className="form-label">
                        Username
                      </label>

                      <input
                        type="text"
                        name="username"
                        className="form-control"
                        placeholder="Choose a username"
                        value={form.username}
                        onChange={updateField}
                        minLength={3}
                        maxLength={30}
                        pattern="[a-zA-Z0-9_]+"
                        autoComplete="username"
                        required
                      />
                    </div>

                    <div className="mb-3">
                      <label className="form-label">
                        Email address
                      </label>

                      <input
                        type="email"
                        name="email"
                        className="form-control"
                        placeholder="you@example.com"
                        value={form.email}
                        onChange={updateField}
                        autoComplete="email"
                        required
                      />
                    </div>
                  </>
                )}

                {mode === "login" && (
                  <div className="mb-3">
                    <label className="form-label">
                      Username or email
                    </label>

                    <input
                      type="text"
                      name="identifier"
                      className="form-control"
                      placeholder="Enter your username or email"
                      value={form.identifier}
                      onChange={updateField}
                      autoComplete="username"
                      required
                    />
                  </div>
                )}

                <div className="mb-4">
                  <label className="form-label">
                    Password
                  </label>

                  <input
                    type="password"
                    name="password"
                    className="form-control"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={updateField}
                    minLength={8}
                    maxLength={72}
                    autoComplete={
                      mode === "login"
                        ? "current-password"
                        : "new-password"
                    }
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn primary-button w-100"
                  disabled={loading}
                >
                  {loading
                    ? "Please wait..."
                    : mode === "login"
                      ? "Sign in"
                      : "Create account"}
                </button>

              </form>

              <p className="auth-footer">
                By continuing, you agree to use ReactionLab
                responsibly and fairly.
              </p>

            </section>
          </div>
        ) : activeView === "game" ? (
          <ReactionGame
            token={token}
            username={user.username}
          />
        ) : (
          <Dashboard token={token} />
        )}

      </main>

      <footer className="app-footer">
        <div className="container">
          ReactionLab &copy; {new Date().getFullYear()}
          <span>Measure. Improve. Compete.</span>
        </div>
      </footer>

    </div>
  );
}

export default App;
