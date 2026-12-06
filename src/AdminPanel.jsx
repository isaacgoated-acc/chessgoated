import { useEffect, useState } from "react";

const levels = [
  { id: "beginner", name: "Beginner", description: "A relaxed opponent that makes unpredictable moves." },
  { id: "easy", name: "Easy", description: "Usually spots simple captures." },
  { id: "intermediate", name: "Intermediate", description: "Looks for checks, captures, and safer moves." },
  { id: "advanced", name: "Advanced", description: "Prefers stronger moves and fewer mistakes." },
  { id: "expert", name: "Expert", description: "A tougher one-move evaluation challenge." },
  { id: "grandmaster", name: "Grandmaster", description: "The strongest built-in practice setting." }
];

export default function AdminPanel({ supabase, user, onStartBot, onLeaderboard }) {
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [players, setPlayers] = useState([]);
  const [bans, setBans] = useState([]);
  const [fairPlayFlags, setFairPlayFlags] = useState([]);
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("Breaking ChessGoated rules");
  const [duration, setDuration] = useState("permanent");
  const [level, setLevel] = useState("beginner");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ players: 0, matches: 0, live: 0 });

  async function refresh() {
    if (!supabase || !user) return;
    setLoading(true);
    const [profileResult, banResult, flagResult, playerCount, matchCount, liveCount] = await Promise.all([
      supabase.from("profiles").select("id,public_id,username,display_name,elo,is_admin").order("public_id", { ascending: true }).limit(100),
      supabase.from("player_bans").select("id,user_id,reason,expires_at,created_at").order("created_at", { ascending: false }),
      supabase.from("fair_play_flags").select("id,game_id,player_id,signal_code,severity,details,detected_at,review_status,review_note").order("detected_at", { ascending: false }).limit(100),
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("matches").select("id", { count: "exact", head: true }),
      supabase.from("live_games").select("id", { count: "exact", head: true }).eq("status", "playing")
    ]);
    setLoading(false);
    if (profileResult.error) { setMessage(profileResult.error.message); return; }
    if (banResult.error) { setMessage(banResult.error.message); return; }
    if (flagResult.error) { setMessage(flagResult.error.message); return; }
    setPlayers(profileResult.data || []);
    setBans(banResult.data || []);
    setFairPlayFlags(flagResult.data || []);
    setStats({ players: playerCount.count || 0, matches: matchCount.count || 0, live: liveCount.count || 0 });
    setMessage("");
  }

  useEffect(() => {
    let active = true;
    async function checkAdmin() {
      if (!supabase || !user) {
        if (active) setChecking(false);
        return;
      }
      const { data, error } = await supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle();
      if (!active) return;
      setAuthorized(!error && data?.is_admin === true);
      setChecking(false);
    }
    checkAdmin();
    return () => { active = false; };
  }, [supabase, user]);

  useEffect(() => {
    if (authorized) refresh();
  }, [authorized]);

  async function banPlayer(playerId) {
    if (playerId === user.id) {
      setMessage("You can't ban your own admin account.");
      return;
    }
    const until = duration === "permanent" ? null : new Date(Date.now() + Number(duration) * 86400000).toISOString();
    const { error } = await supabase.from("player_bans").insert({
      user_id: playerId,
      reason: reason.trim() || "No reason provided",
      expires_at: until,
      created_by: user.id
    });
    if (error) setMessage(error.code === "23505" ? "This player already has a ban. Unban them first if it has expired." : error.message);
    else {
      setMessage("Player banned.");
      refresh();
    }
  }

  async function reviewFlag(flagId, reviewStatus) {
    const { error } = await supabase.from("fair_play_flags").update({
      review_status: reviewStatus,
      reviewed_by: user.id,
      review_note: reviewStatus === "cleared" ? "Reviewed by an administrator; no action taken." : "Requires further investigation."
    }).eq("id", flagId);
    if (error) setMessage(error.message);
    else {
      setMessage("Fair-play review updated.");
      refresh();
    }
  }

  async function unbanPlayer(banId) {
    const { error } = await supabase.from("player_bans").delete().eq("id", banId);
    if (error) setMessage(error.message);
    else {
      setMessage("Ban removed.");
      refresh();
    }
  }

  const filteredPlayers = players.filter(player => {
    const value = query.trim().toLowerCase();
    if (!value) return true;
    return String(player.public_id).includes(value) ||
      (player.username || "").toLowerCase().includes(value) ||
      (player.display_name || "").toLowerCase().includes(value);
  });
  const banByUser = new Map(bans.map(ban => [ban.user_id, ban]));

  if (checking) return <section className="wide admin-page"><p className="muted">Checking administrator access...</p></section>;
  if (!authorized) return <section className="wide admin-page"><div className="panel"><div className="eyebrow">RESTRICTED AREA</div><h1>Admin access required</h1><p className="muted">This account does not have administrator permissions.</p></div></section>;

  return <section className="wide admin-page">
    <div className="eyebrow">CHESSGOATED CONTROL ROOM</div>
    <div className="admin-heading"><div><h1>Admin panel</h1><p className="lead">Manage players, review activity, and run practice bots.</p></div><button className="secondary" onClick={refresh} disabled={loading}>Refresh</button></div>
    {message && <p className="status">{message}</p>}
    <div className="admin-stats">
      <article><strong>{stats.players}</strong><span>Players</span></article>
      <article><strong>{stats.matches}</strong><span>Ranked matches</span></article>
      <article><strong>{stats.live}</strong><span>Live games</span></article>
      <article><strong>{bans.length}</strong><span>Ban records</span></article>
    </div>

    <div className="admin-section">
      <div><div className="eyebrow">AUTO PLAYER</div><h2>Run a practice opponent</h2><p className="muted">Choose a skill level and launch a bot game on the chessboard.</p></div>
      <div className="admin-bot-controls">
        <label>Bot difficulty<select value={level} onChange={event => setLevel(event.target.value)}>{levels.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <p className="muted">{levels.find(item => item.id === level)?.description}</p>
        <button className="primary" onClick={() => onStartBot(level)}>Start {levels.find(item => item.id === level)?.name} game</button>
        <small className="admin-note">These are built-in practice difficulty settings, not official FIDE ratings or a Stockfish engine.</small>
      </div>
    </div>

    <div className="admin-section">
      <div><div className="eyebrow">PLAYER MANAGEMENT</div><h2>Players</h2><p className="muted">Search accounts and apply temporary or permanent site bans.</p></div>
      <div className="admin-player-tools">
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search username or Player ID..." aria-label="Search players"/>
        <input value={reason} onChange={event => setReason(event.target.value)} maxLength={500} placeholder="Ban reason" aria-label="Ban reason"/>
        <label>Ban duration<select value={duration} onChange={event => setDuration(event.target.value)}><option value="permanent">Permanent</option><option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option></select></label>
      </div>
      <div className="admin-player-list">
        {filteredPlayers.map(player => {
          const ban = banByUser.get(player.id);
          const expired = ban?.expires_at && new Date(ban.expires_at).getTime() <= Date.now();
          return <article className="admin-player-row" key={player.id}>
            <div><strong>{player.display_name || player.username || "ChessGoated player"}</strong><small>@{player.username || "no-username"} · Player ID #{player.public_id} · {player.elo ?? 0} ELO</small></div>
            <span className={ban && !expired ? "admin-ban-active" : "admin-ban-clear"}>{ban && !expired ? "Banned" : "Active"}</span>
            {ban ? <button className="secondary" onClick={() => unbanPlayer(ban.id)}>Unban</button> : <button className="admin-danger" disabled={player.id === user.id || player.is_admin} onClick={() => banPlayer(player.id)}>Ban</button>}
          </article>;
        })}
        {!filteredPlayers.length && <p className="muted">No matching players.</p>}
      </div>
    </div>

    <div className="admin-section">
      <div><div className="eyebrow">CURRENT BANS</div><h2>Ban records</h2></div>
      <div className="admin-player-list">
        {bans.length ? bans.map(ban => {
          const player = players.find(item => item.id === ban.user_id);
          return <article className="admin-player-row" key={ban.id}>
            <div><strong>{player?.display_name || player?.username || "Player"}</strong><small>{ban.reason} · {ban.expires_at ? "Until " + new Date(ban.expires_at).toLocaleString() : "Permanent"}</small></div>
            <button className="secondary" onClick={() => unbanPlayer(ban.id)}>Remove ban</button>
          </article>;
        }) : <p className="muted">No ban records.</p>}
      </div>
    </div>

    <div className="admin-section">
      <div><div className="eyebrow">FAIR-PLAY MONITOR</div><h2>Review queue</h2><p className="muted">Review suspicious-pattern signals. A flag is not proof of cheating and must never trigger an automatic ban.</p></div>
      <div className="admin-player-list">
        {fairPlayFlags.length ? fairPlayFlags.map(flag => {
          const player = players.find(item => item.id === flag.player_id);
          return <article className="admin-player-row" key={flag.id}>
            <div><strong>{player?.display_name || player?.username || "Player"} · {flag.severity.toUpperCase()}</strong><small>{flag.signal_code.replaceAll("_"," ")} · {new Date(flag.detected_at).toLocaleString()} · {flag.review_status}</small><small>Game: {flag.game_id}</small></div>
            {flag.review_status === "pending" || flag.review_status === "reviewing" ? <><button className="secondary" onClick={() => reviewFlag(flag.id,"cleared")}>Clear</button><button className="admin-danger" onClick={() => reviewFlag(flag.id,"reviewing")}>Investigate</button></> : <span className="admin-ban-clear">{flag.review_status}</span>}
          </article>;
        }) : <p className="muted">No automated signals yet. Move telemetry and engine analysis are required before reliable detection can run.</p>}
      </div>
    </div>

    <div className="admin-section admin-shortcut">
      <div><div className="eyebrow">RANKINGS</div><h2>Leaderboard</h2><p className="muted">Review the public ELO rankings and player records.</p></div>
      <button className="secondary" onClick={onLeaderboard}>Open leaderboard</button>
    </div>
  </section>;
}
