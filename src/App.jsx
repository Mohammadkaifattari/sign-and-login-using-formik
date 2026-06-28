import React, { useState, useContext, createContext, useEffect } from "react";
import {
  HashRouter,
  Routes,
  Route,
  Navigate,
  Link,
  useNavigate,
} from "react-router-dom";
import { Formik, Form, Field, ErrorMessage } from "formik";
import axios from "axios";

/* ============================================================
   1) AXIOS INSTANCE  (centralized api calling)
   ============================================================ */
const api = axios.create({
  baseURL: "https://jsonplaceholder.typicode.com", // demo base url, replace with your real API
  timeout: 8000,
  headers: { "Content-Type": "application/json" },
});

// Attach token automatically to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Global response/error handling
api.interceptors.response.use(
  (res) => res,
  (err) => {
    console.error("API Error:", err?.message);
    return Promise.reject(err);
  }
);

/* ============================================================
   2) AUTH CONTEXT  (no real backend -> users stored in localStorage,
      but every action is routed through the axios instance "api"
      so swapping to a real backend later is a one-line change)
   ============================================================ */
const AuthContext = createContext(null);

function getUsers() {
  return JSON.parse(localStorage.getItem("users") || "[]");
}
function setUsers(users) {
  localStorage.setItem("users", JSON.stringify(users));
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("currentUser");
    return saved ? JSON.parse(saved) : null;
  });

  // SIGNUP — demo: hits a dummy endpoint via "api" then stores locally
  const signup = async ({ name, email, password }) => {
    await api.post("/posts", { name, email }); // demo network call through axios instance
    const users = getUsers();
    if (users.find((u) => u.email === email)) {
      throw new Error("An account with this email already exists.");
    }
    const newUser = { name, email, password };
    setUsers([...users, newUser]);
    return newUser;
  };

  // LOGIN — demo: hits a dummy endpoint via "api" then validates locally
  const login = async ({ email, password }) => {
    await api.get("/posts/1"); // demo network call through axios instance
    const users = getUsers();
    const found = users.find((u) => u.email === email && u.password === password);
    if (!found) throw new Error("Invalid email or password.");
    const fakeToken = btoa(`${email}:${Date.now()}`);
    localStorage.setItem("token", fakeToken);
    localStorage.setItem("currentUser", JSON.stringify({ name: found.name, email: found.email }));
    setUser({ name: found.name, email: found.email });
    return found;
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("currentUser");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, signup, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

const useAuth = () => useContext(AuthContext);

/* ============================================================
   3) PROTECTED ROUTE
   ============================================================ */
function ProtectedRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

/* ============================================================
   4) SHARED UI BITS
   ============================================================ */
function FieldError({ name }) {
  return (
    <ErrorMessage name={name}>
      {(msg) => <p className="text-red-400 text-xs mt-1">{msg}</p>}
    </ErrorMessage>
  );
}

function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950">
      <div className="w-full max-w-md bg-white/5 backdrop-blur-lg border border-white/10 rounded-3xl p-8">
        <h1 className="text-2xl font-bold text-center text-white">{title}</h1>
        <p className="text-center text-slate-400 text-sm mt-1 mb-6">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

/* ============================================================
   5) SIGNUP PAGE (Formik)
   ============================================================ */
function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const validate = (values) => {
    const errors = {};
    if (!values.name) errors.name = "Name is required";
    if (!values.email) errors.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) errors.email = "Invalid email address";
    if (!values.password) errors.password = "Password is required";
    else if (values.password.length < 6) errors.password = "Minimum 6 characters";
    if (values.confirmPassword !== values.password) errors.confirmPassword = "Passwords do not match";
    return errors;
  };

  return (
    <AuthLayout title="Create Account" subtitle="Sign up to get started">
      <Formik
        initialValues={{ name: "", email: "", password: "", confirmPassword: "" }}
        validate={validate}
        onSubmit={async (values, { setSubmitting }) => {
          setServerError("");
          try {
            await signup(values);
            navigate("/login");
          } catch (err) {
            setServerError(err.message || "Something went wrong");
          } finally {
            setSubmitting(false);
          }
        }}
      >
        {({ isSubmitting }) => (
          <Form className="flex flex-col gap-4">
            <div>
              <Field
                name="name"
                placeholder="Full Name"
                className="w-full rounded-xl px-4 py-3 bg-white/5 border border-white/15 text-white outline-none focus:border-sky-400/60"
              />
              <FieldError name="name" />
            </div>
            <div>
              <Field
                name="email"
                type="email"
                placeholder="Email"
                className="w-full rounded-xl px-4 py-3 bg-white/5 border border-white/15 text-white outline-none focus:border-sky-400/60"
              />
              <FieldError name="email" />
            </div>
            <div>
              <Field
                name="password"
                type="password"
                placeholder="Password"
                className="w-full rounded-xl px-4 py-3 bg-white/5 border border-white/15 text-white outline-none focus:border-sky-400/60"
              />
              <FieldError name="password" />
            </div>
            <div>
              <Field
                name="confirmPassword"
                type="password"
                placeholder="Confirm Password"
                className="w-full rounded-xl px-4 py-3 bg-white/5 border border-white/15 text-white outline-none focus:border-sky-400/60"
              />
              <FieldError name="confirmPassword" />
            </div>

            {serverError && <p className="text-red-400 text-sm text-center">{serverError}</p>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl text-white font-semibold mt-2 bg-gradient-to-r from-blue-600 to-sky-500 hover:opacity-90 disabled:opacity-50 transition"
            >
              {isSubmitting ? "Creating account..." : "Sign Up"}
            </button>

            <p className="text-center text-sm text-slate-400">
              Already have an account?{" "}
              <Link to="/login" className="text-sky-400 hover:underline">
                Login
              </Link>
            </p>
          </Form>
        )}
      </Formik>
    </AuthLayout>
  );
}

/* ============================================================
   6) LOGIN PAGE (Formik)
   ============================================================ */
function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState("");

  const validate = (values) => {
    const errors = {};
    if (!values.email) errors.email = "Email is required";
    if (!values.password) errors.password = "Password is required";
    return errors;
  };

  return (
    <AuthLayout title="Welcome Back" subtitle="Login to your account">
      <Formik
        initialValues={{ email: "", password: "" }}
        validate={validate}
        onSubmit={async (values, { setSubmitting }) => {
          setServerError("");
          try {
            await login(values);
            navigate("/dashboard");
          } catch (err) {
            setServerError(err.message || "Login failed");
          } finally {
            setSubmitting(false);
          }
        }}
      >
        {({ isSubmitting }) => (
          <Form className="flex flex-col gap-4">
            <div>
              <Field
                name="email"
                type="email"
                placeholder="Email"
                className="w-full rounded-xl px-4 py-3 bg-white/5 border border-white/15 text-white outline-none focus:border-sky-400/60"
              />
              <FieldError name="email" />
            </div>
            <div>
              <Field
                name="password"
                type="password"
                placeholder="Password"
                className="w-full rounded-xl px-4 py-3 bg-white/5 border border-white/15 text-white outline-none focus:border-sky-400/60"
              />
              <FieldError name="password" />
            </div>

            {serverError && <p className="text-red-400 text-sm text-center">{serverError}</p>}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl text-white font-semibold mt-2 bg-gradient-to-r from-blue-600 to-sky-500 hover:opacity-90 disabled:opacity-50 transition"
            >
              {isSubmitting ? "Logging in..." : "Login"}
            </button>

            <p className="text-center text-sm text-slate-400">
              No account?{" "}
              <Link to="/signup" className="text-sky-400 hover:underline">
                Sign up
              </Link>
            </p>
          </Form>
        )}
      </Formik>
    </AuthLayout>
  );
}

/* ============================================================
   7) DASHBOARD (protected)
   ============================================================ */
function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const res = await api.get("/posts?_limit=5"); // demo call via axios instance
      setPosts(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
  const fetchPosts = async () => {
    setLoading(true);
    try {
      const res = await api.get("/posts?_limit=5");
      setPosts(res.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };
  fetchPosts();
}, []);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen p-6 bg-slate-950">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Dashboard</h1>
            <p className="text-slate-400 text-sm">
              Welcome, {user?.name} ({user?.email})
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="bg-red-500/20 text-red-300 border border-red-500/40 px-4 py-2 rounded-xl hover:bg-red-500/30 transition"
          >
            Logout
          </button>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-white mb-3">Sample data via Axios instance</h2>
          {loading ? (
            <p className="text-slate-400 text-sm">Loading...</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {posts.map((p) => (
                <li key={p.id} className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <p className="text-sm font-semibold text-sky-300">
                    #{p.id} {p.title}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">{p.body}</p>
                </li>
              ))}
            </ul>
          )}
          <button
            onClick={fetchPosts}
            className="mt-4 px-4 py-2 rounded-xl text-white text-sm font-semibold bg-gradient-to-r from-blue-600 to-sky-500 hover:opacity-90 transition"
          >
            Refresh Data
          </button>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 text-sm text-slate-400">
          This is a protected route — only visible after login. Token is stored in{" "}
          <code className="text-sky-300">localStorage</code> and auto-attached by the Axios interceptor.
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   8) APP / ROUTES
   ============================================================ */
export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}