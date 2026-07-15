import { useState } from "react";
import { supabase } from "./supabaseClient";
import { Loader2, LogIn, Eye, EyeOff } from "lucide-react";

export default function Auth() {
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) { setError("Email et mot de passe requis."); return; }
    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err) setError(err.message === "Invalid login credentials" ? "Email ou mot de passe incorrect." : err.message);
    setLoading(false);
  };

  return (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      background: "#faf8f4", padding: 24,
    }}>
      {/* Logo / titre */}
      <div style={{ textAlign: "center", marginBottom: 32 }}>
        <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: 11, letterSpacing: 3, color: "#8a6d3b", fontWeight: 600, marginBottom: 6 }}>
          CRDA · REGISTRE DE CAISSE
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 700, color: "#2b2620" }}>Gestion Budgétaire</h1>
        <p style={{ color: "#8a7d6a", marginTop: 6, fontSize: 14 }}>Connecte-toi pour accéder à l'application</p>
      </div>

      {/* Formulaire */}
      <form
        onSubmit={handleLogin}
        style={{
          background: "#fff", border: "2px solid #2b2620", borderRadius: 12,
          padding: 28, width: "100%", maxWidth: 380,
          boxShadow: "0 4px 24px rgba(0,0,0,0.06)",
        }}
      >
        <label style={labelSt}>Adresse e-mail</label>
        <input
          type="email" value={email} autoComplete="email" autoFocus
          onChange={(e) => setEmail(e.target.value)}
          placeholder="exemple@crda.ne"
          style={{ ...inputSt, marginBottom: 16 }}
        />

        <label style={labelSt}>Mot de passe</label>
        <div style={{ position: "relative", marginBottom: 20 }}>
          <input
            type={showPwd ? "text" : "password"} value={password}
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            style={{ ...inputSt, paddingRight: 42 }}
          />
          <button
            type="button"
            onClick={() => setShowPwd(!showPwd)}
            style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", border: "none", background: "none", cursor: "pointer", color: "#8a7d6a", padding: 2 }}
          >
            {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>

        {error && (
          <div style={{ background: "#fff5f5", border: "1px solid #d6b8b8", borderRadius: 6, padding: "8px 12px", color: "#7a3b3b", fontSize: 13, marginBottom: 16 }}>
            {error}
          </div>
        )}

        <button
          type="submit" disabled={loading}
          style={{
            width: "100%", padding: "11px 0", borderRadius: 8, border: "none",
            background: "#2b2620", color: "#fff", fontWeight: 700, fontSize: 15,
            cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.7 : 1,
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            fontFamily: "inherit",
          }}
        >
          {loading ? <Loader2 size={17} className="spin" /> : <LogIn size={17} />}
          {loading ? "Connexion…" : "Se connecter"}
        </button>
      </form>

      <p style={{ marginTop: 20, fontSize: 12, color: "#b0a89a", textAlign: "center" }}>
        Les comptes sont créés par l'administrateur.<br />Contacte-le si tu n'as pas accès.
      </p>
    </div>
  );
}

const labelSt = { display: "block", fontSize: 12, fontWeight: 600, letterSpacing: 1, color: "#8a7d6a", marginBottom: 6 };
const inputSt = { width: "100%", padding: "9px 12px", border: "1px solid #c9c0ae", borderRadius: 7, fontSize: 14, background: "#faf8f4", color: "#2b2620", fontFamily: "inherit" };
