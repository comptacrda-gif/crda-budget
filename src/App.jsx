import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "./supabaseClient";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  Plus, Trash2, Edit2, X, ArrowDownCircle, ArrowUpCircle,
  Wallet, Loader2, Check, AlertTriangle, LogOut,
  FileSpreadsheet, FileText, Download, Upload, Save,
} from "lucide-react";

/* ── Palette ── */
const PALETTE = [
  { label: "Brun",   value: "#8a6d3b" },
  { label: "Vert",   value: "#2f6b5e" },
  { label: "Rouge",  value: "#7a3b3b" },
  { label: "Bleu",   value: "#2c4a7a" },
  { label: "Violet", value: "#5a3b7a" },
  { label: "Orange", value: "#b35a1a" },
  { label: "Gris",   value: "#4a4a4a" },
  { label: "Rose",   value: "#8a3b6b" },
];

const hex2soft = (hex) => {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},0.10)`;
};

const fmt = (n) => new Intl.NumberFormat("fr-FR").format(Number(n)||0) + " F";
const today = () => new Date().toISOString().slice(0,10);

/* ════════════════════════════════════════════════════ */
export default function App({ session }) {
  const [caisses,    setCaisses]    = useState([]);
  const [activeId,   setActiveId]   = useState(null);
  const [ops,        setOps]        = useState({});
  const [loading,    setLoading]    = useState(true);
  const [opsLoading, setOpsLoading] = useState(false);

  /* Caisse modal */
  const [showCaisseModal, setShowCaisseModal] = useState(false);
  const [editingCaisse,   setEditingCaisse]   = useState(null);
  const [caisseForm,      setCaisseForm]       = useState({ label:"", color:"#8a6d3b" });
  const [caisseSaving,    setCaisseSaving]     = useState(false);
  const [caisseError,     setCaisseError]      = useState("");
  const [deleteTarget,    setDeleteTarget]     = useState(null);

  /* Op form (ajout) */
  const [opForm,  setOpForm]  = useState({ date:"", type:"sortie", montant:"", designation:"" });
  const [opError, setOpError] = useState("");
  const [opSaving,setOpSaving]= useState(false);

  /* Op edit modal */
  const [editingOp,   setEditingOp]   = useState(null);
  const [editOpForm,  setEditOpForm]  = useState({ date:"", type:"sortie", montant:"", designation:"" });
  const [editOpError, setEditOpError] = useState("");
  const [editOpSaving,setEditOpSaving]= useState(false);

  /* Backup/restore */
  const [backupLoading,  setBackupLoading]  = useState(false);
  const [restoreLoading, setRestoreLoading] = useState(false);
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false);
  const [pendingRestore, setPendingRestore] = useState(null);
  const restoreInput = useRef(null);

  /* Toast */
  const [toast, setToast] = useState(null);
  const showToast = (msg, type="ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleLogout = () => supabase.auth.signOut();

  /* ── Chargement caisses ── */
  const loadCaisses = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("caisses").select("*").order("created_at",{ ascending:true });
    if (error) showToast("Erreur : " + error.message, "err");
    else if (data) {
      setCaisses(data);
      if (data.length > 0) setActiveId(p => p ?? data[0].id);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadCaisses(); }, [loadCaisses]);

  /* ── Chargement opérations ── */
  const loadOps = useCallback(async (caisseId) => {
    if (!caisseId) return;
    setOpsLoading(true);
    const { data, error } = await supabase
      .from("operations").select("*")
      .eq("caisse_id", caisseId)
      .order("date",{ ascending:true });
    if (!error && data) setOps(p => ({ ...p, [caisseId]: data }));
    setOpsLoading(false);
  }, []);

  useEffect(() => {
    if (activeId && !ops[activeId]) loadOps(activeId);
  }, [activeId, ops, loadOps]);

  /* ── Données actives ── */
  const activeCaisse = caisses.find(c => c.id === activeId);
  const activeOps    = (ops[activeId] || []).slice().reverse();
  const totalE = activeOps.reduce((s,o) => o.type==="entree" ? s+Number(o.montant) : s, 0);
  const totalS = activeOps.reduce((s,o) => o.type==="sortie" ? s+Number(o.montant) : s, 0);
  const solde  = totalE - totalS;
  const grandSolde = Object.entries(ops).reduce((sum,[,list]) => {
    const e = list.reduce((s,o)=>o.type==="entree"?s+Number(o.montant):s,0);
    const s = list.reduce((s,o)=>o.type==="sortie"?s+Number(o.montant):s,0);
    return sum+(e-s);
  }, 0);

  /* ── Caisses CRUD ── */
  const openNewCaisse = () => {
    setEditingCaisse(null);
    setCaisseForm({ label:"", color:"#8a6d3b" });
    setCaisseError("");
    setShowCaisseModal(true);
  };
  const openEditCaisse = (c, ev) => {
    ev.stopPropagation();
    setEditingCaisse(c);
    setCaisseForm({ label:c.label, color:c.color });
    setCaisseError("");
    setShowCaisseModal(true);
  };
  const saveCaisse = async () => {
    const label = caisseForm.label.trim();
    if (!label) { setCaisseError("Le nom est requis."); return; }
    setCaisseSaving(true);
    if (editingCaisse) {
      const { error } = await supabase.from("caisses").update({ label, color:caisseForm.color }).eq("id",editingCaisse.id);
      if (error) { setCaisseError(error.message); }
      else {
        setCaisses(p => p.map(c => c.id===editingCaisse.id ? {...c,label,color:caisseForm.color} : c));
        showToast("Caisse modifiée.");
        setShowCaisseModal(false);
      }
    } else {
      const { data, error } = await supabase.from("caisses").insert({ label, color:caisseForm.color }).select().single();
      if (error) { setCaisseError(error.message); }
      else {
        setCaisses(p => [...p, data]);
        setActiveId(data.id);
        showToast("Caisse créée.");
        setShowCaisseModal(false);
      }
    }
    setCaisseSaving(false);
  };
  const confirmDeleteCaisse = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from("caisses").delete().eq("id",deleteTarget.id);
    if (error) showToast("Erreur : "+error.message,"err");
    else {
      setCaisses(p => p.filter(c => c.id!==deleteTarget.id));
      setOps(p => { const n={...p}; delete n[deleteTarget.id]; return n; });
      if (activeId===deleteTarget.id) {
        const rem = caisses.filter(c=>c.id!==deleteTarget.id);
        setActiveId(rem[0]?.id ?? null);
      }
      showToast("Caisse supprimée.");
    }
    setDeleteTarget(null);
  };

  /* ── Opérations : Ajout ── */
  const addOp = async (ev) => {
    ev.preventDefault();
    const montant = Number(opForm.montant);
    if (!montant||montant<=0) { setOpError("Montant invalide."); return; }
    if (!opForm.designation.trim()) { setOpError("Désignation requise."); return; }
    setOpError(""); setOpSaving(true);
    const payload = {
      caisse_id: activeId,
      date: opForm.date || today(),
      type: opForm.type,
      montant,
      designation: opForm.designation.trim(),
    };
    const { data, error } = await supabase.from("operations").insert(payload).select().single();
    if (error) setOpError(error.message);
    else {
      setOps(p => ({ ...p, [activeId]: [...(p[activeId]||[]), data] }));
      setOpForm({ date:"", type:"sortie", montant:"", designation:"" });
    }
    setOpSaving(false);
  };

  /* ── Opérations : Suppression ── */
  const deleteOp = async (id) => {
    const { error } = await supabase.from("operations").delete().eq("id",id);
    if (!error) setOps(p => ({ ...p, [activeId]: p[activeId].filter(o=>o.id!==id) }));
    else showToast("Erreur : "+error.message,"err");
  };

  /* ── Opérations : Modification ── */
  const openEditOp = (op) => {
    setEditingOp(op);
    setEditOpForm({ date:op.date, type:op.type, montant:String(op.montant), designation:op.designation });
    setEditOpError("");
  };
  const saveEditOp = async () => {
    const montant = Number(editOpForm.montant);
    if (!montant||montant<=0) { setEditOpError("Montant invalide."); return; }
    if (!editOpForm.designation.trim()) { setEditOpError("Désignation requise."); return; }
    setEditOpSaving(true);
    const payload = {
      date: editOpForm.date || today(),
      type: editOpForm.type,
      montant,
      designation: editOpForm.designation.trim(),
    };
    const { data, error } = await supabase.from("operations").update(payload).eq("id",editingOp.id).select().single();
    if (error) setEditOpError(error.message);
    else {
      setOps(p => ({ ...p, [activeId]: p[activeId].map(o=>o.id===editingOp.id?data:o) }));
      showToast("Opération modifiée.");
      setEditingOp(null);
    }
    setEditOpSaving(false);
  };

  /* ── Export Excel ── */
  const exportExcel = () => {
    const rows = activeOps.slice().reverse();
    const data = [
      ["N°","Date","Type","Désignation","Montant (F)"],
      ...rows.map((op,i) => [i+1, op.date, op.type==="entree"?"Entrée":"Sortie", op.designation, Number(op.montant)]),
      [],
      ["","","","Total Entrées", totalE],
      ["","","","Total Sorties", totalS],
      ["","","","Solde",         solde],
    ];
    const ws = XLSX.utils.aoa_to_sheet(data);
    ws["!cols"] = [{wch:5},{wch:12},{wch:10},{wch:50},{wch:16}];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, activeCaisse.label);
    XLSX.writeFile(wb, `${activeCaisse.label}_${today()}.xlsx`);
  };

  /* ── Export PDF ── */
  const exportPDF = () => {
    const doc = new jsPDF();
    doc.setFont("helvetica","bold");
    doc.setFontSize(16);
    doc.text(`Caisse : ${activeCaisse.label}`, 14, 18);
    doc.setFont("helvetica","normal");
    doc.setFontSize(10);
    doc.text(`Exporté le ${today()}`, 14, 26);

    autoTable(doc, {
      startY: 32,
      head: [["N°","Date","Type","Désignation","Montant"]],
      body: activeOps.slice().reverse().map((op,i) => [
        i+1, op.date,
        op.type==="entree"?"Entrée":"Sortie",
        op.designation,
        fmt(op.montant),
      ]),
      foot: [[
        "","","",
        { content:"Total Entrées", styles:{fontStyle:"bold"} }, fmt(totalE),
      ],[
        "","","",
        { content:"Total Sorties", styles:{fontStyle:"bold"} }, fmt(totalS),
      ],[
        "","","",
        { content:"Solde", styles:{fontStyle:"bold"} }, fmt(solde),
      ]],
      headStyles:  { fillColor:[43,38,32] },
      footStyles:  { fillColor:[244,236,223], textColor:[43,38,32] },
      alternateRowStyles: { fillColor:[250,248,244] },
      styles: { fontSize:9 },
      columnStyles: { 4:{ halign:"right" } },
    });

    doc.save(`${activeCaisse.label}_${today()}.pdf`);
  };

  /* ── Sauvegarde JSON ── */
  const handleBackup = async () => {
    setBackupLoading(true);
    // Charger toutes les opérations de toutes les caisses
    const allOps = {};
    for (const c of caisses) {
      const { data } = await supabase.from("operations").select("*").eq("caisse_id",c.id).order("date",{ascending:true});
      allOps[c.id] = data || [];
    }
    const payload = {
      version: 1,
      exported_at: new Date().toISOString(),
      caisses,
      operations: allOps,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type:"application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `crda_backup_${today()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Sauvegarde téléchargée.");
    setBackupLoading(false);
  };

  /* ── Restauration JSON ── */
  const handleRestoreFile = (ev) => {
    const file = ev.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const payload = JSON.parse(e.target.result);
        if (!payload.caisses || !payload.operations) throw new Error("Fichier invalide.");
        setPendingRestore(payload);
        setShowRestoreConfirm(true);
      } catch {
        showToast("Fichier JSON invalide.","err");
      }
    };
    reader.readAsText(file);
    ev.target.value = "";
  };

  const confirmRestore = async () => {
    if (!pendingRestore) return;
    setRestoreLoading(true);
    setShowRestoreConfirm(false);
    try {
      // 1. Supprimer tout
      await supabase.from("operations").delete().neq("id","00000000-0000-0000-0000-000000000000");
      await supabase.from("caisses").delete().neq("id","00000000-0000-0000-0000-000000000000");
      // 2. Insérer les caisses
      const { data: newCaisses, error: errC } = await supabase
        .from("caisses")
        .insert(pendingRestore.caisses.map(c=>({ id:c.id, label:c.label, color:c.color, created_at:c.created_at })))
        .select();
      if (errC) throw errC;
      // 3. Insérer les opérations
      const allOps = Object.values(pendingRestore.operations).flat();
      if (allOps.length > 0) {
        const { error: errO } = await supabase.from("operations").insert(
          allOps.map(o=>({ id:o.id, caisse_id:o.caisse_id, date:o.date, type:o.type, montant:o.montant, designation:o.designation, created_at:o.created_at }))
        );
        if (errO) throw errO;
      }
      // 4. Recharger
      setCaisses(newCaisses);
      setOps({});
      setActiveId(newCaisses[0]?.id ?? null);
      showToast("Restauration réussie ✅");
    } catch (err) {
      showToast("Erreur lors de la restauration : "+err.message,"err");
    }
    setPendingRestore(null);
    setRestoreLoading(false);
  };

  /* ════════ RENDER ════════ */
  if (loading) return (
    <div style={{ display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",gap:12,color:"#8a7d6a" }}>
      <Loader2 size={22} className="spin"/> Chargement…
    </div>
  );

  return (
    <div style={{ minHeight:"100vh" }}>

      {/* HEADER */}
      <header style={{ borderBottom:"2px solid #2b2620", padding:"16px 24px", display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:8 }}>
        <div>
          <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:11, letterSpacing:3, color:"#8a6d3b", fontWeight:600 }}>CRDA · REGISTRE DE CAISSE</div>
          <h1 style={{ fontSize:22, fontWeight:700, marginTop:2 }}>Gestion Budgétaire</h1>
        </div>
        <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:6 }}>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:11, color:"#8a7d6a", textTransform:"uppercase", letterSpacing:1 }}>Solde global</div>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:20, fontWeight:700, color:grandSolde>=0?"#2f6b5e":"#7a3b3b" }}>{fmt(grandSolde)}</div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <span style={{ fontSize:12, color:"#8a7d6a" }}>{session?.user?.email}</span>
            <button onClick={handleLogout} style={{ display:"flex",alignItems:"center",gap:5,padding:"5px 10px",border:"1px solid #c9c0ae",borderRadius:6,background:"#fff",cursor:"pointer",color:"#8a7d6a",fontSize:12 }}>
              <LogOut size={13}/> Déconnexion
            </button>
          </div>
        </div>
      </header>

      {/* ONGLETS */}
      <div style={{ display:"flex", alignItems:"flex-end", gap:4, padding:"16px 24px 0", flexWrap:"wrap", borderBottom:"2px solid #2b2620" }}>
        {caisses.map(c => {
          const isActive = c.id===activeId;
          return (
            <div key={c.id} style={{ position:"relative", display:"flex", alignItems:"center" }}>
              <button onClick={()=>setActiveId(c.id)} style={{ padding:"9px 30px 9px 14px", borderRadius:"8px 8px 0 0", border:"2px solid #2b2620", borderBottom:isActive?`2px solid ${c.color}`:"2px solid #2b2620", background:isActive?hex2soft(c.color):"#fff", fontWeight:isActive?700:500, cursor:"pointer", color:isActive?c.color:"#2b2620", marginBottom:isActive?-2:0, display:"flex", alignItems:"center", gap:8, transition:"all 0.15s" }}>
                <span style={{ width:10, height:10, borderRadius:"50%", background:c.color, flexShrink:0 }}/>
                {c.label}
              </button>
              {isActive && (
                <button onClick={(ev)=>openEditCaisse(c,ev)} title="Modifier" style={{ position:"absolute", right:6, top:"50%", transform:"translateY(-50%)", border:"none", background:"transparent", cursor:"pointer", color:c.color, padding:2 }}>
                  <Edit2 size={12}/>
                </button>
              )}
            </div>
          );
        })}
        <button onClick={openNewCaisse} style={{ padding:"9px 14px", borderRadius:"8px 8px 0 0", border:"2px dashed #c9c0ae", borderBottom:"2px solid #2b2620", background:"transparent", cursor:"pointer", color:"#8a7d6a", display:"flex", alignItems:"center", gap:6, fontWeight:500 }}>
          <Plus size={15}/> Nouvelle caisse
        </button>
      </div>

      {/* CONTENU */}
      <main style={{ padding:24, maxWidth:980, margin:"0 auto" }}>
        {!activeId || !activeCaisse ? (
          <div style={{ padding:48, textAlign:"center", color:"#a89c84" }}>
            <p style={{ marginBottom:12 }}>Aucune caisse. Crée la première.</p>
            <button onClick={openNewCaisse} style={btnSt("#2b2620")}>
              <Plus size={15}/> Créer une caisse
            </button>
          </div>
        ) : (
          <>
            {/* Barre de titre + actions */}
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16, flexWrap:"wrap", gap:8 }}>
              <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                <span style={{ width:14, height:14, borderRadius:"50%", background:activeCaisse.color }}/>
                <span style={{ fontWeight:700, fontSize:18 }}>{activeCaisse.label}</span>
              </div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap", alignItems:"center" }}>
                {/* Export */}
                <button onClick={exportExcel} title="Exporter Excel" style={btnOutline("#2f6b5e")}>
                  <FileSpreadsheet size={14}/> Excel
                </button>
                <button onClick={exportPDF} title="Exporter PDF" style={btnOutline("#7a3b3b")}>
                  <FileText size={14}/> PDF
                </button>
                {/* Séparateur */}
                <div style={{ width:1, height:24, background:"#c9c0ae", margin:"0 2px" }}/>
                {/* Backup / Restore */}
                <button onClick={handleBackup} disabled={backupLoading} title="Sauvegarder toutes les données" style={btnOutline("#2c4a7a")}>
                  {backupLoading ? <Loader2 size={14} className="spin"/> : <Save size={14}/>} Sauvegarde
                </button>
                <button onClick={()=>restoreInput.current.click()} disabled={restoreLoading} title="Restaurer depuis JSON" style={btnOutline("#8a6d3b")}>
                  {restoreLoading ? <Loader2 size={14} className="spin"/> : <Upload size={14}/>} Restaurer
                </button>
                <input ref={restoreInput} type="file" accept=".json" onChange={handleRestoreFile} style={{ display:"none" }}/>
                {/* Supprimer caisse */}
                <div style={{ width:1, height:24, background:"#c9c0ae", margin:"0 2px" }}/>
                <button onClick={()=>setDeleteTarget(activeCaisse)} style={btnOutline("#7a3b3b")}>
                  <Trash2 size={13}/> Supprimer la caisse
                </button>
              </div>
            </div>

            {/* Stats */}
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, marginBottom:20 }}>
              <StatCard label="Entrées" value={fmt(totalE)} icon={<ArrowDownCircle size={15}/>} color="#2f6b5e"/>
              <StatCard label="Sorties" value={fmt(totalS)} icon={<ArrowUpCircle size={15}/>}   color="#7a3b3b"/>
              <StatCard label="Solde"   value={fmt(solde)}  icon={<Wallet size={15}/>}          color={solde>=0?activeCaisse.color:"#7a3b3b"}/>
            </div>

            {/* Formulaire ajout */}
            <form onSubmit={addOp} style={{ background:"#fff", border:"2px solid #2b2620", borderRadius:10, padding:16, marginBottom:20 }}>
              <div style={{ fontSize:11, fontWeight:700, letterSpacing:1, color:"#8a7d6a", marginBottom:10 }}>
                NOUVELLE OPÉRATION — {activeCaisse.label.toUpperCase()}
              </div>
              <div style={{ display:"flex", gap:10, flexWrap:"wrap", marginBottom:10 }}>
                <input type="date" value={opForm.date} onChange={e=>setOpForm({...opForm,date:e.target.value})} style={inputSt("140px")}/>
                <select value={opForm.type} onChange={e=>setOpForm({...opForm,type:e.target.value})} style={inputSt("130px")}>
                  <option value="entree">➕ Entrée</option>
                  <option value="sortie">➖ Sortie</option>
                </select>
                <input type="number" placeholder="Montant" value={opForm.montant} min="1" onChange={e=>setOpForm({...opForm,montant:e.target.value})} style={inputSt("140px")}/>
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <input type="text" placeholder="Désignation" value={opForm.designation} onChange={e=>setOpForm({...opForm,designation:e.target.value})} style={{ ...inputSt(), flex:1 }}/>
                <button type="submit" disabled={opSaving} style={btnSt(activeCaisse.color)}>
                  {opSaving?<Loader2 size={15} className="spin"/>:<Plus size={15}/>} Ajouter
                </button>
              </div>
              {opError && <p style={{ color:"#7a3b3b", fontSize:13, marginTop:8 }}>{opError}</p>}
            </form>

            {/* Table opérations */}
            <div style={{ background:"#fff", border:"2px solid #2b2620", borderRadius:10, overflow:"hidden" }}>
              <div style={{ display:"grid", gridTemplateColumns:"100px 80px 1fr 120px 72px", padding:"10px 14px", fontSize:11, fontWeight:700, letterSpacing:1, color:"#8a7d6a", borderBottom:"1px solid #e5ddc8" }}>
                <span>DATE</span><span>TYPE</span><span>DÉSIGNATION</span><span style={{textAlign:"right"}}>MONTANT</span><span/>
              </div>
              {opsLoading ? (
                <div style={{ display:"flex", justifyContent:"center", padding:24, color:"#8a7d6a", gap:8 }}>
                  <Loader2 size={16} className="spin"/> Chargement…
                </div>
              ) : activeOps.length===0 ? (
                <div style={{ padding:28, textAlign:"center", color:"#a89c84", fontSize:14 }}>
                  Aucune opération. Ajoute la première ci-dessus.
                </div>
              ) : activeOps.map(op => (
                <div key={op.id} className="row-hover fade-in" style={{ display:"grid", gridTemplateColumns:"100px 80px 1fr 120px 72px", padding:"10px 14px", fontSize:14, borderBottom:"1px solid #f1ebdc", alignItems:"center" }}>
                  <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:12, color:"#8a7d6a" }}>{op.date}</span>
                  <span style={{ fontWeight:600, fontSize:12, color:op.type==="entree"?"#2f6b5e":"#7a3b3b" }}>{op.type==="entree"?"Entrée":"Sortie"}</span>
                  <span>{op.designation}</span>
                  <span style={{ textAlign:"right", fontFamily:"'IBM Plex Mono',monospace", fontWeight:600 }}>{fmt(op.montant)}</span>
                  <div style={{ display:"flex", justifyContent:"center", gap:4 }}>
                    <button onClick={()=>openEditOp(op)} aria-label="Modifier" style={{ border:"none", background:"none", cursor:"pointer", color:"#8a7d6a", padding:4 }}>
                      <Edit2 size={14}/>
                    </button>
                    <button onClick={()=>deleteOp(op.id)} aria-label="Supprimer" style={{ border:"none", background:"none", cursor:"pointer", color:"#c9bfaf", padding:4 }}>
                      <Trash2 size={14}/>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </main>

      {/* MODAL : Caisse */}
      {showCaisseModal && (
        <Modal onClose={()=>setShowCaisseModal(false)} title={editingCaisse?"Modifier la caisse":"Nouvelle caisse"}>
          <label style={labelSt}>Nom de la caisse</label>
          <input type="text" value={caisseForm.label} autoFocus onChange={e=>setCaisseForm({...caisseForm,label:e.target.value})} onKeyDown={e=>e.key==="Enter"&&saveCaisse()} placeholder="ex : COMPTA, FPV…" style={{ ...inputSt(), width:"100%", marginBottom:16 }}/>
          <label style={labelSt}>Couleur</label>
          <div style={{ display:"flex", gap:8, flexWrap:"wrap", marginBottom:16 }}>
            {PALETTE.map(p => (
              <button key={p.value} onClick={()=>setCaisseForm({...caisseForm,color:p.value})} title={p.label} style={{ width:32, height:32, borderRadius:"50%", background:p.value, border:caisseForm.color===p.value?"3px solid #2b2620":"3px solid transparent", cursor:"pointer", position:"relative" }}>
                {caisseForm.color===p.value && <Check size={14} color="#fff" style={{ position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)" }}/>}
              </button>
            ))}
          </div>
          {caisseError && <p style={{ color:"#7a3b3b", fontSize:13, marginBottom:10 }}>{caisseError}</p>}
          <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
            <button onClick={()=>setShowCaisseModal(false)} style={btnSt("#8a7d6a",true)}>Annuler</button>
            <button onClick={saveCaisse} disabled={caisseSaving} style={btnSt(caisseForm.color)}>
              {caisseSaving?<Loader2 size={14} className="spin"/>:<Check size={14}/>}
              {editingCaisse?"Enregistrer":"Créer"}
            </button>
          </div>
        </Modal>
      )}

      {/* MODAL : Modifier opération */}
      {editingOp && (
        <Modal onClose={()=>setEditingOp(null)} title="Modifier l'opération">
          <label style={labelSt}>Date</label>
          <input type="date" value={editOpForm.date} onChange={e=>setEditOpForm({...editOpForm,date:e.target.value})} style={{ ...inputSt(), width:"100%", marginBottom:12 }}/>
          <label style={labelSt}>Type</label>
          <select value={editOpForm.type} onChange={e=>setEditOpForm({...editOpForm,type:e.target.value})} style={{ ...inputSt(), width:"100%", marginBottom:12 }}>
            <option value="entree">➕ Entrée</option>
            <option value="sortie">➖ Sortie</option>
          </select>
          <label style={labelSt}>Montant (F)</label>
          <input type="number" value={editOpForm.montant} min="1" onChange={e=>setEditOpForm({...editOpForm,montant:e.target.value})} style={{ ...inputSt(), width:"100%", marginBottom:12 }}/>
          <label style={labelSt}>Désignation</label>
          <input type="text" value={editOpForm.designation} onChange={e=>setEditOpForm({...editOpForm,designation:e.target.value})} style={{ ...inputSt(), width:"100%", marginBottom:16 }}/>
          {editOpError && <p style={{ color:"#7a3b3b", fontSize:13, marginBottom:10 }}>{editOpError}</p>}
          <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
            <button onClick={()=>setEditingOp(null)} style={btnSt("#8a7d6a",true)}>Annuler</button>
            <button onClick={saveEditOp} disabled={editOpSaving} style={btnSt("#2b2620")}>
              {editOpSaving?<Loader2 size={14} className="spin"/>:<Check size={14}/>} Enregistrer
            </button>
          </div>
        </Modal>
      )}

      {/* MODAL : Supprimer caisse */}
      {deleteTarget && (
        <Modal onClose={()=>setDeleteTarget(null)} title="Supprimer la caisse">
          <div style={{ display:"flex", gap:12, alignItems:"flex-start", marginBottom:20 }}>
            <AlertTriangle size={22} color="#b35a1a" style={{ flexShrink:0, marginTop:2 }}/>
            <p style={{ lineHeight:1.5 }}>Supprimer <strong>{deleteTarget.label}</strong> effacera définitivement toutes ses opérations. Cette action est irréversible.</p>
          </div>
          <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
            <button onClick={()=>setDeleteTarget(null)} style={btnSt("#8a7d6a",true)}>Annuler</button>
            <button onClick={confirmDeleteCaisse} style={btnSt("#7a3b3b")}><Trash2 size={14}/> Supprimer</button>
          </div>
        </Modal>
      )}

      {/* MODAL : Confirmer restauration */}
      {showRestoreConfirm && (
        <Modal onClose={()=>setShowRestoreConfirm(false)} title="Confirmer la restauration">
          <div style={{ display:"flex", gap:12, alignItems:"flex-start", marginBottom:20 }}>
            <AlertTriangle size={22} color="#b35a1a" style={{ flexShrink:0, marginTop:2 }}/>
            <div style={{ lineHeight:1.6 }}>
              <p>Cette action va <strong>remplacer toutes les données actuelles</strong> par celles du fichier de sauvegarde :</p>
              <ul style={{ margin:"8px 0 0 16px", fontSize:13, color:"#8a7d6a" }}>
                <li>{pendingRestore?.caisses?.length} caisse(s)</li>
                <li>{Object.values(pendingRestore?.operations||{}).flat().length} opération(s)</li>
                <li>Sauvegarde du {pendingRestore?.exported_at?.slice(0,10)}</li>
              </ul>
            </div>
          </div>
          <div style={{ display:"flex", justifyContent:"flex-end", gap:8 }}>
            <button onClick={()=>setShowRestoreConfirm(false)} style={btnSt("#8a7d6a",true)}>Annuler</button>
            <button onClick={confirmRestore} style={btnSt("#2c4a7a")}><Upload size={14}/> Restaurer</button>
          </div>
        </Modal>
      )}

      {/* TOAST */}
      {toast && (
        <div style={{ position:"fixed", bottom:24, right:24, zIndex:1000, background:toast.type==="err"?"#7a3b3b":"#2b2620", color:"#fff", padding:"12px 18px", borderRadius:8, fontWeight:500, fontSize:14, boxShadow:"0 4px 20px rgba(0,0,0,0.2)", animation:"fadeIn 0.2s ease" }}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}

/* ── Composants ── */
function StatCard({ label, value, icon, color }) {
  return (
    <div style={{ background:"#fff", border:"2px solid #2b2620", borderRadius:10, padding:"12px 14px" }}>
      <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:11, fontWeight:700, letterSpacing:1, color:"#8a7d6a", marginBottom:4 }}>
        {icon} {label.toUpperCase()}
      </div>
      <div style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:18, fontWeight:700, color }}>{value}</div>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.45)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:999, padding:16 }} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{ background:"#faf8f4", border:"2px solid #2b2620", borderRadius:12, padding:24, width:"100%", maxWidth:420, animation:"fadeIn 0.15s ease" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <h2 style={{ fontSize:18, fontWeight:700 }}>{title}</h2>
          <button onClick={onClose} style={{ border:"none", background:"none", cursor:"pointer", color:"#8a7d6a" }}><X size={20}/></button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ── Styles helpers ── */
const inputSt = (minW="auto") => ({
  padding:"8px 10px", border:"1px solid #c9c0ae", borderRadius:6,
  flex:`1 1 ${minW}`, background:"#fff", fontSize:14, fontFamily:"inherit",
});
const labelSt = { display:"block", fontSize:12, fontWeight:600, letterSpacing:1, color:"#8a7d6a", marginBottom:6 };
const btnSt = (bg, outline=false) => ({
  display:"inline-flex", alignItems:"center", gap:6,
  padding:"7px 14px", borderRadius:6, fontSize:13, fontWeight:600, cursor:"pointer",
  border:outline?`2px solid ${bg}`:"none",
  background:outline?"transparent":bg,
  color:outline?bg:"#fff", whiteSpace:"nowrap", fontFamily:"inherit",
});
const btnOutline = (color) => ({
  display:"inline-flex", alignItems:"center", gap:5,
  padding:"6px 11px", borderRadius:6, fontSize:12, fontWeight:600, cursor:"pointer",
  border:`1.5px solid ${color}`, background:"#fff", color, whiteSpace:"nowrap", fontFamily:"inherit",
});
