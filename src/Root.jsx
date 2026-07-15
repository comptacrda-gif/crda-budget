import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import Auth from "./Auth";
import App from "./App";
import { Loader2 } from "lucide-react";

export default function Root() {
  const [session, setSession] = useState(undefined); // undefined = en cours de vérification

  useEffect(() => {
    // Récupère la session active au démarrage
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session ?? null);
    });

    // Écoute les changements (login / logout)
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // Chargement initial
  if (session === undefined) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", gap: 12, color: "#8a7d6a" }}>
        <Loader2 size={22} className="spin" /> Chargement…
      </div>
    );
  }

  // Non connecté → page de login
  if (!session) return <Auth />;

  // Connecté → application principale
  return <App session={session} />;
}
