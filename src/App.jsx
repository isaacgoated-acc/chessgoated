import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { supabase } from "./lib/supabaseClient";
import AdminPanel from "./AdminPanel";

const lessons = [
  ["Welcome to chess", "Chess is a two-player game. White moves first. Your goal is to checkmate the other king."],
  ["Meet the pieces", "Pawns move forward. Rooks move in straight lines. Bishops move diagonally. Knights move in an L-shape and jump over pieces. Queens move in straight or diagonal lines. Kings move one square."],
  ["Check and checkmate", "Check means your king is attacked, so you must respond. Checkmate means the king cannot escape and the game ends."],
  ["Ready to practice", "Take your time, protect your pieces, and look at what your opponent's last move changed. Now try a friendly bot game."]
];
const bots = [
  {id:"beginner",name:"Beginner Bot",level:"Beginner",detail:"A relaxed opponent for learning the basics."},
  {id:"easy",name:"Easy Bot",level:"Easy",detail:"Starts to notice simple captures."},
  {id:"intermediate",name:"Intermediate Bot",level:"Intermediate",detail:"Looks for checks, captures, and safer moves."},
  {id:"advanced",name:"Advanced Bot",level:"Advanced",detail:"Chooses stronger moves more consistently."},
  {id:"expert",name:"Expert Bot",level:"Expert",detail:"A challenging built-in practice setting."},
  {id:"grandmaster",name:"Grandmaster Bot",level:"Grandmaster",detail:"The strongest built-in practice setting."}
];
const rankTiers = [{name:"Fresh Pawn",min:0},{name:"Board Walker",min:200},{name:"Fork Finder",min:400},{name:"Club Grinder",min:600},{name:"Tactical Threat",min:800},{name:"Candidate Master",min:1000},{name:"FIDE Master",min:1200},{name:"International Master",min:1400},{name:"Grandmaster",min:1600},{name:"GM +1 · Super GM",min:1800},{name:"GM +2 · Engine Killer",min:2000},{name:"GM +3 · 4D Tactician",min:2200},{name:"GM +4 · Board Oracle",min:2400},{name:"GM +5 · Stockfish's Nightmare",min:2600},{name:"GM +6 · Chess Demigod",min:2800},{name:"GM +7 · The 64-Square Sovereign",min:3000},{name:"GM +8 · Omniscient Tactician",min:3200},{name:"GM +9 · Certified Goat",min:3400},{name:"GM +10 · isaac.. goated?",min:3600}];
const getRank = elo => [...rankTiers].reverse().find(rank => (elo||0)>=rank.min) || rankTiers[0];
const boardThemes = [
  {name:"Classic Wood",min:0,rank:"Fresh Pawn"},
  {name:"Obsidian & Gold",min:1600,rank:"Grandmaster"},
  {name:"Neon Cyber",min:2600,rank:"GM +5 · Stockfish's Nightmare"},
  {name:"Master of Chess",min:3200,rank:"GM +8 · Omniscient Tactician"}
];
const randomBotNames = ["KnightRider_42","PawnStorm","BishopBop","RookRocket","CheckmateMilo","QueenOfChaos","ForkWizard","CastleCrusher","PixelPawn","EnPassantEnjoyer","BlunderBuddy","SilentKnight","Goatling","TheLastRook","MangoKnight","CloudBishop","TurboPawn","MysteryRook","CometQueen","TinyGrandmaster"];
const arcadeModes = [
  {name:"Glitch / Patch Notes Chess",group:"Solo chaos",players:"2",ratingPool:null,description:"Every four rounds, a silly rule modifier changes the board for two turns."},
  {name:"RNG Loot Box Chess",group:"Solo chaos",players:"2",ratingPool:null,description:"Captures can grant mystery abilities. Effects are playful and clearly explained when triggered."},
  {name:"Sudden Death Shrinking Board",group:"Solo chaos",players:"2",ratingPool:null,description:"The outer squares disappear over time, creating a smaller endgame."},
  {name:"Sabotage / Bribe Chess",group:"Solo chaos",players:"2",ratingPool:null,description:"Spend earned coins to persuade eligible pieces to switch teams. Kings stay loyal."},
  {name:"Ragdoll / Physics Chess",group:"Solo chaos",players:"2",ratingPool:null,description:"Sliding pieces create gentle knockback effects and temporary stuns."},
  {name:"Free-for-all Classic Chess",group:"Multiplayer",players:"3–8",ratingPool:"multiplayer",description:"A traditional multi-player chess arena. Every player earns or loses Multiplayer ELO."},
  {name:"Battle Royale Shrinking Board",group:"Multiplayer",players:"2–8",ratingPool:null,description:"A free-for-all on a large board. Last king standing wins."},
  {name:"Imposter Chess",group:"Multiplayer",players:"4–8",ratingPool:null,description:"Work together against a boss while hidden tricksters try harmless board disruptions."},
  {name:"Hot Potato Bomb Chess",group:"Multiplayer",players:"3–8",ratingPool:null,description:"A countdown token moves around the board. The blast uses a cartoon-style effect."},
  {name:"Simultaneous Real-Time Chaos",group:"Multiplayer",players:"2–8",ratingPool:null,description:"Everyone moves with individual cooldowns in a fast arcade arena."},
  {name:"Chess Musical Chairs",group:"Multiplayer",players:"3–8",ratingPool:null,description:"Every few rounds, players swap which army they control."},
  {name:"Team Classic Chess",group:"Teams",players:"2v2–4v4",ratingPool:"team",description:"A regular chess team match with shared army control and separate Team ELO."},
  {name:"Hive Mind / Democracy Teams",group:"Teams",players:"2v2–4v4",ratingPool:"team",description:"Teammates vote on moves and each get one veto."},
  {name:"Bodyguard / VIP Chess",group:"Teams",players:"2v2–4v4",ratingPool:"team",description:"Protect your team's VIP king while bodyguards control the other pieces."},
  {name:"Relay Race / Tag-Team Chaos",group:"Teams",players:"2v2–4v4",ratingPool:"team",description:"Teammates take short turns on the same board."},
  {name:"Bughouse Supply Drop",group:"Teams",players:"2v2–4v4",ratingPool:"team",description:"Captured pieces become reinforcements for a teammate's board."},
  {name:"Traitor in the Ranks",group:"Teams",players:"3v3–4v4",ratingPool:null,description:"Secret double agents add a deduction twist to team matches."}
];
function moderateComment(value) {
  const text = value.trim();
  if (!text) return "Write a comment first.";
  if (text.length > 280) return "Comments must be 280 characters or fewer.";
  if (/https?:\/\/|www\./i.test(text) || /(.)\1{7,}/i.test(text)) return "That comment was blocked by the family-friendly chat filter. Please reword it without links or spam.";
  if (/\b(?:idiot|stupid|dumb)\b/i.test(text)) return "Please keep comments respectful. That wording was blocked.";
  return "";
}
const icons = {wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"};
const values = {p:1,n:3,b:3,r:5,q:9,k:100};
const pieceNames = {p:"Pawn",n:"Knight",b:"Bishop",r:"Rook",q:"Queen",k:"King"};

function botMove(game, level) {
  const moves = game.moves({verbose:true});
  if (!moves.length) return null;
  if (level === "beginner") return moves[Math.floor(Math.random()*moves.length)];
  const noise = {easy:4,intermediate:2.2,advanced:1.1,expert:0.35,grandmaster:0.05}[level] ?? 2;
  const shortlist = {easy:8,intermediate:5,advanced:3,expert:2,grandmaster:1}[level] ?? 5;
  const ranked = moves.map(move => {
    let score = Math.random() * noise;
    if (move.captured) score += values[move.captured] * 1.5;
    if (move.promotion) score += 8;
    const copy = new Chess(game.fen());
    copy.move(move);
    if (copy.isCheck()) score += 2;
    if (copy.isCheckmate()) score += 1000;
    if (copy.isDraw()) score -= 1;
    return {move,score};
  }).sort((a,b) => b.score-a.score);
  return ranked[Math.floor(Math.random()*Math.min(shortlist,ranked.length))].move;
}

function FourPlayerBoard({roster=[],teamMode=false}) {
  const order=["r","n","b","q","k","b","n","r"];
  const armies=[
    {id:"red",name:roster[0]?.name||"Red rival",color:"Red",back:Array.from({length:8},(_,i)=>({r:0,c:i+3,p:order[i]})),pawns:Array.from({length:8},(_,i)=>({r:1,c:i+3,p:"p"}))},
    {id:"blue",name:roster[1]?.name||"Blue rival",color:"Blue",back:Array.from({length:8},(_,i)=>({r:i+3,c:0,p:order[7-i]})),pawns:Array.from({length:8},(_,i)=>({r:i+3,c:1,p:"p"}))},
    {id:"green",name:roster[2]?.name||"Green rival",color:"Green",back:Array.from({length:8},(_,i)=>({r:i+3,c:13,p:order[i]})),pawns:Array.from({length:8},(_,i)=>({r:i+3,c:12,p:"p"}))},
    {id:"white",name:"You",color:"White",back:Array.from({length:8},(_,i)=>({r:13,c:i+3,p:order[i]})),pawns:Array.from({length:8},(_,i)=>({r:12,c:i+3,p:"p"}))}
  ];
  const pieces=new Map();
  armies.forEach(army=>[...army.back,...army.pawns].forEach(piece=>pieces.set(piece.r+","+piece.c,{...piece,army:army.id})));
  const cells=[];
  for(let r=0;r<14;r++) for(let c=0;c<14;c++) {
    const corner=(r<3&&c<3)||(r<3&&c>10)||(r>10&&c<3)||(r>10&&c>10);
    if(!corner) cells.push({r,c,piece:pieces.get(r+","+c)});
  }
  const glyph={k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"};
  return <div className="four-player-wrap">
    <div className="four-player-label top"><b className="army-dot red"/> {armies[0].name} · {teamMode ? "Team A" : "Red"}</div>
    <div className="four-player-middle">
      <div className="four-player-label side"><b className="army-dot blue"/> {armies[1].name} · {teamMode ? "Team B" : "Blue"}</div>
      <div className="four-player-board" role="img" aria-label="Four-player chess board with red, blue, green and white armies">
        {cells.map(({r,c,piece})=><div key={r+"-"+c} className={"four-player-cell "+((r+c)%2?"dark":"light")}>
          {piece&&<span className={"army-piece "+piece.army}>{glyph[piece.p]}</span>}
        </div>)}
      </div>
      <div className="four-player-label side"><b className="army-dot green"/> {armies[2].name} · {teamMode ? "Team B" : "Green"}</div>
    </div>
    <div className="four-player-label bottom"><b className="army-dot white"/> You · {teamMode ? "Team A" : "White"}</div>
    <div className="four-player-legend">{teamMode ? <><span><b className="army-dot white"/> Team A</span><span><b className="army-dot blue"/> Team B</span></> : armies.map(army=><span key={army.id}><b className={"army-dot "+army.id}/>{army.color}</span>)}</div>
  </div>;
}

function ChessBoard({position, labelPrefix="Chess board"}) {
  const board = position.board();
  return <div className="board">{board.map((row,r)=>row.map((piece,c)=>{
    const square=String.fromCharCode(97+c)+(8-r);
    return <div key={square} aria-label={labelPrefix+" "+square} className={"square "+((r+c)%2?"dark":"light")}>
      {piece && <span title={(piece.color==="w"?"White ":"Black ")+pieceNames[piece.type]} aria-label={(piece.color==="w"?"White ":"Black ")+pieceNames[piece.type]} className={piece.color==="w"?"white-piece":"black-piece"}>{icons[piece.color+piece.type]}</span>}
      {c===0&&<small>{8-r}</small>}
      {r===7&&<i>{String.fromCharCode(97+c)}</i>}
    </div>;
  }))}</div>;
}

export default function App() {
  const routePages = {"/":"home","/tutorial":"tutorial","/play":"bots","/play/bot":"game","/live":"live","/leaderboard":"leaderboard","/account":"account","/login":"login","/signup":"signup","/players":"players","/admin":"admin","/rules":"rules","/arcade":"arcade"};
  const pageRoutes = {home:"/",tutorial:"/tutorial",bots:"/play",game:"/play/bot",live:"/live",leaderboard:"/leaderboard",account:"/account",login:"/login",signup:"/signup",players:"/players",admin:"/admin",rules:"/rules",arcade:"/arcade"};
  const pageFromPath = () => {
    const path = window.location.pathname;
    if (/^\/player\/\d+$/.test(path)) return "profile";
    return routePages[path] || (localStorage.getItem("cg-tutorial-done") ? "home" : "tutorial");
  };
  const [page,setPageState] = useState(pageFromPath);
  const [selectedPlayerId,setSelectedPlayerId] = useState(() => {
    const match = window.location.pathname.match(/^\/player\/(\d+)$/);
    return match ? Number(match[1]) : null;
  });
  const setPage = (nextPage) => {
    setPageState(nextPage);
    const nextPath = pageRoutes[nextPage] || "/";
    if (window.location.pathname !== nextPath) window.history.pushState({}, "", nextPath);
  };
  const [lesson,setLesson] = useState(0);
  const [game,setGame] = useState(() => new Chess());
  const [bot,setBot] = useState("beginner");
  const [botDisplayName,setBotDisplayName] = useState("Pawnie");
  const [activeArcadeMode,setActiveArcadeMode] = useState(null);
  const [arcadeBotRoster,setArcadeBotRoster] = useState([]);
  const [selected,setSelected] = useState(null);
  const [targets,setTargets] = useState([]);
  const [pendingPromotion,setPendingPromotion] = useState([]);
  const [hint,setHint] = useState("");
  const [user,setUser] = useState(null);
  const [isAdmin,setIsAdmin] = useState(false);
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [authMode,setAuthMode] = useState(() => window.location.pathname === "/signup" ? "signup" : "signin");
  const [authMessage,setAuthMessage] = useState("");
  const [liveGames,setLiveGames] = useState([]);
  const [myElo,setMyElo] = useState(null);
  const [selectedLiveGameId,setSelectedLiveGameId] = useState(null);
  const [liveError,setLiveError] = useState("");
  const [liveBotEnabledGameId,setLiveBotEnabledGameId] = useState(null);
  const [liveBotLevel,setLiveBotLevel] = useState("intermediate");
  const [liveBotColor,setLiveBotColor] = useState("w");
  const [liveBotBusy,setLiveBotBusy] = useState(false);
  const [liveBotMessage,setLiveBotMessage] = useState("");
  const [adminAutoEnabled,setAdminAutoEnabled] = useState(false);
  const [adminAutoLevel,setAdminAutoLevel] = useState("intermediate");
  const [adminAutoColor,setAdminAutoColor] = useState("b");
  const [adminAutoMessage,setAdminAutoMessage] = useState("");
  const [leaderboardRows,setLeaderboardRows] = useState([]);
  const [leaderboardLoading,setLeaderboardLoading] = useState(false);
  const [leaderboardError,setLeaderboardError] = useState("");
  const [leaderboardPool,setLeaderboardPool] = useState("standard");
  const [modeRatings,setModeRatings] = useState([]);
  const [profile,setProfile] = useState(null);
  const [profileLoading,setProfileLoading] = useState(false);
  const [profileMessage,setProfileMessage] = useState("");
  const [profileUsername,setProfileUsername] = useState("");
  const [profileDisplayName,setProfileDisplayName] = useState("");
  const [profileAvatarUrl,setProfileAvatarUrl] = useState("");
  const [peopleQuery,setPeopleQuery] = useState("");
  const [peopleResults,setPeopleResults] = useState([]);
  const [peopleLoading,setPeopleLoading] = useState(false);
  const [peopleError,setPeopleError] = useState("");
  const [viewedPlayer,setViewedPlayer] = useState(null);
  const [playerMatches,setPlayerMatches] = useState([]);
  const [playerBotGames,setPlayerBotGames] = useState([]);
  const [playerLoading,setPlayerLoading] = useState(false);
  const [playerError,setPlayerError] = useState("");
  const [savedPracticePgn,setSavedPracticePgn] = useState("");
  const [liveComments,setLiveComments] = useState([]);
  const [commentDraft,setCommentDraft] = useState("");
  const [commentMessage,setCommentMessage] = useState("");
  const [commentBusy,setCommentBusy] = useState(false);
  const [liveSearch,setLiveSearch] = useState("");
  const [rankRange,setRankRange] = useState("400");

  useEffect(() => {
    const handleBack = () => {
    const match = window.location.pathname.match(/^\/player\/(\d+)$/);
      setSelectedPlayerId(match ? Number(match[1]) : null);
      setPageState(pageFromPath());
    };
    window.addEventListener("popstate", handleBack);
    return () => window.removeEventListener("popstate", handleBack);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setUser(data.session?.user ?? null));
    const {data} = supabase.auth.onAuthStateChange((_event,session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!user || !supabase) { setMyElo(null); return; }
    supabase.from("profiles").select("elo").eq("id",user.id).maybeSingle().then(({data})=>setMyElo(data?.elo ?? 0));
  },[user]);

  useEffect(() => {
    if (page !== "live") return;
    if (!supabase) {
      setLiveError("Live games need the Supabase connection.");
      return;
    }
    let active = true;
    const refresh = async () => {
      const {data,error} = await supabase
        .from("live_games")
        .select("id,white_user_id,black_user_id,white_username,black_username,status,fen,moves,pgn,position_version,created_at,updated_at")
        .eq("status","active")
        .order("updated_at",{ascending:false})
        .limit(50);
      if (!active) return;
      if (error) {
        setLiveError(error.message);
        return;
      }
      setLiveError("");
      let rows = data || [];
      const ids=[...new Set(rows.flatMap(row=>[row.white_user_id,row.black_user_id]).filter(Boolean))];
      if(ids.length){
        const {data:ratingRows}=await supabase.from("profiles").select("id,elo,is_admin").in("id",ids);
        const ratings=Object.fromEntries((ratingRows||[]).map(row=>[row.id,{elo:row.elo||0,isAdmin:row.is_admin===true}]));
        rows=rows.map(row=>({...row,white_elo:ratings[row.white_user_id]?.elo??null,black_elo:ratings[row.black_user_id]?.elo??null,white_is_admin:ratings[row.white_user_id]?.isAdmin??false,black_is_admin:ratings[row.black_user_id]?.isAdmin??false}));
      }
      setLiveGames(rows);
      setSelectedLiveGameId(current => current && rows.some(row=>row.id===current) ? current : rows[0]?.id ?? null);
    };
    refresh();
    const channel = supabase
      .channel("chessgoated-live-games")
      .on("postgres_changes",{event:"*",schema:"public",table:"live_games"},refresh)
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  },[page]);

  useEffect(() => {
    if (!user || !supabase) {
      setIsAdmin(false);
      return;
    }
    let active = true;
    supabase.from("profiles").select("is_admin").eq("id",user.id).maybeSingle().then(({data,error}) => {
      if (active) setIsAdmin(!error && data?.is_admin === true);
    });
    return () => { active = false; };
  },[user]);

  useEffect(() => {
    if (!user || !supabase) return;
    let active = true;
    supabase.from("player_bans")
      .select("reason,expires_at")
      .eq("user_id",user.id)
      .maybeSingle()
      .then(({data,error}) => {
        if (!active || error || !data) return;
        if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) return;
        setAuthMessage("This account is banned: " + data.reason);
        setPage("login");
        supabase.auth.signOut();
      });
    return () => { active = false; };
  },[user]);

  useEffect(() => {
    if (page !== "account" || !user || !supabase) return;
    let active = true;
    setProfileLoading(true);
    supabase.from("profiles")
      .select("id,public_id,username,display_name,avatar_url,elo,peak_elo,wins,losses,draws,games_played,created_at")
      .eq("id",user.id)
      .maybeSingle()
      .then(({data,error}) => {
        if (!active) return;
        setProfileLoading(false);
        if (error) { setProfileMessage(error.message); return; }
        if (!data) {
          setProfile(null);
          setProfileMessage("Your ChessGoated profile hasn't been created yet. Please sign out and sign back in, or contact support if this keeps happening.");
          return;
        }
        setProfile(data);
        setProfileUsername(data.username || "");
        setProfileDisplayName(data.display_name || "");
        setProfileAvatarUrl(data.avatar_url || "");
        setProfileMessage("");
      });
    return () => { active = false; };
  },[page,user]);

  useEffect(() => {
    if (!user || !supabase) { setModeRatings([]); return; }
    let active = true;
    supabase.from("ranked_mode_ratings").select("rating_pool,elo,peak_elo,wins,losses,draws,games_played").eq("user_id",user.id)
      .then(({data,error}) => { if (active && !error) setModeRatings(data || []); });
    return () => { active = false; };
  },[user]);

  useEffect(() => {
    if (page !== "profile" || !selectedPlayerId || !supabase) return;
    let active = true;
    setPlayerLoading(true);
    setPlayerError("");
    setViewedPlayer(null);
    setPlayerMatches([]);
    setPlayerBotGames([]);
    const loadPlayer = async () => {
      const {data:player,error} = await supabase.from("profiles")
        .select("id,public_id,username,display_name,avatar_url,elo,peak_elo,wins,losses,draws,games_played,created_at")
        .eq("public_id",selectedPlayerId)
        .maybeSingle();
      if (!active) return;
      if (error || !player) {
        setPlayerLoading(false);
        setPlayerError(error?.message || "We couldn't find a player with that ID.");
        return;
      }
      setViewedPlayer(player);
      const matchFilter = "white_user_id.eq." + player.id + ",black_user_id.eq." + player.id;
      const {data:matches,error:matchError} = await supabase.from("matches")
        .select("id,white_user_id,black_user_id,result,pgn,rated,created_at")
        .or(matchFilter)
        .order("created_at",{ascending:false})
        .limit(30);
      if (!active) return;
      if (matchError) {
        setPlayerError(matchError.message);
      } else {
        const opponentIds = [...new Set((matches || []).map(match => match.white_user_id === player.id ? match.black_user_id : match.white_user_id))];
        let opponents = [];
        if (opponentIds.length) {
          const {data} = await supabase.from("profiles").select("id,public_id,username,display_name").in("id",opponentIds);
          opponents = data || [];
        }
        const opponentMap = Object.fromEntries(opponents.map(item => [item.id,item]));
        setPlayerMatches((matches || []).map(match => {
          const opponentId = match.white_user_id === player.id ? match.black_user_id : match.white_user_id;
          const opponent = opponentMap[opponentId];
          return {...match,opponentName:opponent?.display_name || opponent?.username || "Player",opponentPublicId:opponent?.public_id};
        }));
      }
      if (user?.id === player.id) {
        const {data:games,error:gamesError} = await supabase.from("games")
          .select("id,opponent_type,pgn,result,moves_count,created_at")
          .eq("user_id",player.id)
          .order("created_at",{ascending:false})
          .limit(30);
        if (!active) return;
        if (!gamesError) setPlayerBotGames(games || []);
      }
      if (active) setPlayerLoading(false);
    };
    loadPlayer();
    return () => { active = false; };
  },[page,selectedPlayerId,user]);

  useEffect(() => {
    if (page !== "leaderboard") return;
    if (!supabase) {
      setLeaderboardError("Supabase is not connected. Check the Render environment settings.");
      return;
    }
    let active = true;
    setLeaderboardLoading(true);
    const source = leaderboardPool === "standard"
      ? supabase.from("leaderboard").select("user_id,public_id,username,display_name,avatar_url,elo,peak_elo,wins,losses,draws,games_played,rank").order("rank",{ascending:true})
      : supabase.from("ranked_mode_leaderboard").select("user_id,public_id,username,display_name,avatar_url,elo,peak_elo,wins,losses,draws,games_played,rank").eq("rating_pool",leaderboardPool).order("rank",{ascending:true});
    source.limit(100).then(({data,error}) => {
      if (!active) return;
      setLeaderboardLoading(false);
      if (error) { setLeaderboardError(error.message); return; }
      setLeaderboardError("");
      setLeaderboardRows(data || []);
    });
    return () => { active = false; };
  },[page,leaderboardPool]);

  useEffect(() => {
    if (page !== "game" || !user || !supabase || !game.isGameOver()) return;
    const pgn = game.pgn();
    if (!pgn || pgn === savedPracticePgn) return;
    const result = game.isDraw() ? "draw" : game.turn() === "w" ? "loss" : "win";
    setSavedPracticePgn(pgn);
    supabase.from("games").insert({
      user_id:user.id,
      opponent_type:activeArcadeMode ? botDisplayName : bot,
      pgn,
      result,
      moves_count:game.history().length
    }).then(({error}) => {
      if (error) setHint("Game finished, but it couldn't be saved: " + error.message);
    });
  },[game,page,user,bot,botDisplayName,activeArcadeMode,savedPracticePgn]);

  useEffect(() => {
    if (page !== "game" || !isAdmin || !adminAutoEnabled || (activeArcadeMode?.group === "Multiplayer" || activeArcadeMode?.group === "Teams") || game.isGameOver() || game.turn() !== adminAutoColor) return;
    const timer = setTimeout(() => {
      setGame(current => {
        if (current.isGameOver() || current.turn() !== adminAutoColor) return current;
        const move = botMove(current,adminAutoLevel);
        if (!move) return current;
        const next = new Chess(current.fen());
        next.move({from:move.from,to:move.to,promotion:move.promotion || "q"});
        return next;
      });
      setAdminAutoMessage("Autoplayer made a move for "+(adminAutoColor==="w"?"White":"Black")+".");
    },500);
    return () => clearTimeout(timer);
  },[game,page,isAdmin,adminAutoEnabled,adminAutoColor,adminAutoLevel,activeArcadeMode]);

  useEffect(() => {
    if (page !== "game" || (isAdmin && adminAutoEnabled && adminAutoColor === "b") || game.turn() !== "b" || game.isGameOver()) return;
    const timer = setTimeout(() => {
      setGame(current => {
        if (current.turn() !== "b" || current.isGameOver()) return current;
        const move = botMove(current,bot);
        if (!move) return current;
        const next = new Chess(current.fen());
        next.move(move);
        return next;
      });
      setHint("The bot has moved. Your turn!");
    },450);
    return () => clearTimeout(timer);
  },[game,page,bot,isAdmin,adminAutoEnabled,adminAutoColor]);

  function beginTutorial() {
    localStorage.setItem("cg-tutorial-done","yes");
    setPage("home");
  }

  function startGame(id, opponentName) {
    setActiveArcadeMode(null);
    setArcadeBotRoster([]);
    setBot(id);
    setBotDisplayName(opponentName || randomBotNames[Math.floor(Math.random()*randomBotNames.length)]);
    setGame(new Chess());
    setSavedPracticePgn("");
    setSelected(null);
    setTargets([]);
    setPendingPromotion([]);
    setHint("You are White. Click one of your pieces to see where it can move.");
    setPage("game");
  }

  function startArcadeBotPractice(mode) {
    const shuffled = [...randomBotNames].sort(() => Math.random() - 0.5);
    const count = mode.group === "Teams" ? 3 : mode.group === "Multiplayer" ? 3 : 1;
    const roster = shuffled.slice(0,count).map((name,index)=>({
      name,
      role: mode.group === "Teams" ? (index===0 ? "Your teammate" : "Opposing team") : mode.group === "Multiplayer" ? "Rival" : "Opponent"
    }));
    setActiveArcadeMode(mode);
    setArcadeBotRoster(roster);
    setBot("intermediate");
    setBotDisplayName(roster.find(item=>item.role!=="Your teammate")?.name || shuffled[0]);
    setGame(new Chess());
    setSavedPracticePgn("");
    setSelected(null);
    setTargets([]);
    setPendingPromotion([]);
    setHint("This is an unrated bot practice preview. The special rules for this mode are not active yet.");
    setPage("game");
  }

  function makePlayerMove(move) {
    const next = new Chess(game.fen());
    try {
      next.move({from:move.from,to:move.to,promotion:move.promotion || "q"});
      setGame(next);
      setSelected(null);
      setTargets([]);
      setPendingPromotion([]);
      setHint(next.isGameOver() ? "Game finished. Nice practice!" : "Move made. Watch the bot's reply.");
    } catch {}
  }

  function clickSquare(square) {
    if (game.isGameOver() || game.turn() !== "w" || pendingPromotion.length) return;
    if (selected && targets.includes(square)) {
      const choices = game.moves({square:selected,verbose:true}).filter(move => move.to === square);
      if (choices.some(move => move.promotion)) {
        setPendingPromotion(choices);
        return;
      }
      if (choices[0]) makePlayerMove(choices[0]);
      return;
    }
    const piece = game.get(square);
    if (piece?.color === "w") {
      setSelected(square);
      setTargets([...new Set(game.moves({square,verbose:true}).map(move => move.to))]);
    } else {
      setSelected(null);
      setTargets([]);
    }
  }

  function moveHint() {
    const moves = game.moves({verbose:true});
    const suggestion = moves.find(move => move.captured) || moves[0];
    setHint(suggestion ? "Practice hint: consider moving " + suggestion.from + " to " + suggestion.to + ". This helper is only available in bot practice." : "No legal moves are available.");
  }

  async function saveProfile(event) {
    event.preventDefault();
    if (!supabase || !user) return;
    const username = profileUsername.trim().replace(/^@/,"");
    const displayName = profileDisplayName.trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      setProfileMessage("Username must be 3–20 characters and use only letters, numbers, or underscores.");
      return;
    }
    if (displayName.length > 24) {
      setProfileMessage("Display name must be 24 characters or less.");
      return;
    }
    const avatarUrl = profileAvatarUrl.trim();
    if (avatarUrl && (!/^https:\/\//i.test(avatarUrl) || avatarUrl.length > 500)) {
      setProfileMessage("Avatar URL must be a valid HTTPS link under 500 characters.");
      return;
    }
    setProfileMessage("Saving...");
    const {data,error} = await supabase.from("profiles")
      .update({username,display_name:displayName || null,avatar_url:avatarUrl || null})
      .eq("id",user.id)
      .select("id,public_id,username,display_name,avatar_url,elo,peak_elo,wins,losses,draws,games_played,created_at")
      .maybeSingle();
    if (error) {
      setProfileMessage(error.code === "23505" ? "That username is already taken." : error.message);
      return;
    }
    if (!data) {
      setProfileMessage("Your profile wasn't updated. The profile row may be missing or your account may not have permission to edit it.");
      return;
    }
    setProfile(data);
    setProfileUsername(data.username || "");
    setProfileDisplayName(data.display_name || "");
    setProfileAvatarUrl(data.avatar_url || "");
    setProfileMessage("Profile saved.");
  }

  async function searchPeople(event) {
    event.preventDefault();
    if (!supabase) { setPeopleError("Supabase is not connected."); return; }
    const term = peopleQuery.trim().replace(/[^a-zA-Z0-9_ ]/g,"");
    if (!term) { setPeopleResults([]); setPeopleError("Enter a username, display name, or player ID."); return; }
    setPeopleLoading(true);
    setPeopleError("");
    let query = supabase.from("profiles")
      .select("id,public_id,username,display_name,avatar_url,elo,wins,losses,draws,games_played")
      .limit(30)
      .order("public_id",{ascending:true});
    if (/^\d+$/.test(term)) query = query.eq("public_id",Number(term));
    else query = query.or("username.ilike.%"+term+"%,display_name.ilike.%"+term+"%");
    const {data,error} = await query;
    setPeopleLoading(false);
    if (error) { setPeopleError(error.message); return; }
    setPeopleResults(data || []);
    if (!data?.length) setPeopleError("No players found. Try another search.");
  }

  function openPlayer(publicId) {
    const id = Number(publicId);
    if (!Number.isSafeInteger(id) || id < 1) return;
    setSelectedPlayerId(id);
    setPageState("profile");
    setPlayerError("");
    const path = "/player/" + id;
    if (window.location.pathname !== path) window.history.pushState({}, "", path);
  }

  async function authSubmit(event) {
    event.preventDefault();
    if (!supabase) {
      setAuthMessage("Supabase is not connected yet. Add the project URL and publishable key.");
      return;
    }
    setAuthMessage("");
    const result = authMode === "signup"
      ? await supabase.auth.signUp({email:email.trim(),password})
      : await supabase.auth.signInWithPassword({email:email.trim(),password});
    if (result.error) {
      setAuthMessage(result.error.message);
      return;
    }
    if (authMode === "signup" && !result.data.session) {
      setAuthMessage("Account created! Check your email to confirm your address, then sign in.");
      setAuthMode("signin");
      setPage("login");
      return;
    }
    setAuthMessage("Signed in!");
    setPassword("");
    setPage("account");
  }

  const rankedLiveGames = liveGames.filter(item => {
    const range = Number(rankRange);
    const ratings = [item.white_elo,item.black_elo].filter(value=>value!==null);
    const withinRange = myElo===null || ratings.every(value=>Math.abs(value-myElo)<=range);
    const term = liveSearch.trim().toLowerCase();
    const matchesSearch = !term || [item.white_username,item.black_username].some(name=>(name||"").toLowerCase().includes(term));
    return withinRange && matchesSearch;
  });
  const selectedLiveGame = liveGames.find(item=>item.id===selectedLiveGameId) || null;

  async function postGameComment(event) {
    event.preventDefault();
    if (!supabase || !user || !selectedLiveGame) return;
    const moderationMessage = moderateComment(commentDraft);
    if (moderationMessage) { setCommentMessage(moderationMessage); return; }
    setCommentBusy(true);
    setCommentMessage("");
    const {data:profileData}=await supabase.from("profiles").select("username,display_name").eq("id",user.id).maybeSingle();
    const username=profileData?.display_name||profileData?.username||"Player";
    const {error}=await supabase.from("live_game_comments").insert({game_id:selectedLiveGame.id,user_id:user.id,username,body:commentDraft.trim()});
    setCommentBusy(false);
    if (error) { setCommentMessage(error.message); return; }
    setCommentDraft("");
    setCommentMessage("Comment sent.");
  }

  useEffect(() => {
    if (page!=="live" || !selectedLiveGame || !supabase) { setLiveComments([]); return; }
    let active=true;
    const load=async()=>{
      const {data,error}=await supabase.from("live_game_comments").select("id,username,body,created_at").eq("game_id",selectedLiveGame.id).order("created_at",{ascending:true}).limit(100);
      if (!active) return;
      if (!error) setLiveComments(data||[]);
      else setCommentMessage(error.message);
    };
    load();
    const channel=supabase.channel("live-comments-"+selectedLiveGame.id).on("postgres_changes",{event:"INSERT",schema:"public",table:"live_game_comments",filter:"game_id=eq."+selectedLiveGame.id},payload=>{
      if(active) setLiveComments(current=>current.some(item=>item.id===payload.new.id)?current:[...current,payload.new]);
    }).subscribe();
    return ()=>{active=false;supabase.removeChannel(channel);};
  },[page,selectedLiveGame?.id]);


  useEffect(() => {
    if (page !== "live" || !isAdmin || !user || !selectedLiveGame || liveBotEnabledGameId !== selectedLiveGame.id) {
      setLiveBotBusy(false);
      return;
    }
    const adminColor = liveBotColor;
    if (!["active","playing"].includes(selectedLiveGame.status)) return;
    let current;
    try { current = new Chess(selectedLiveGame.fen); } catch { return; }
    if (current.isGameOver() || current.turn() !== adminColor || liveBotBusy) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLiveBotBusy(true);
      const before = current.fen();
      const move = botMove(current, liveBotLevel);
      if (!move) {
        setLiveBotBusy(false);
        return;
      }
      const next = new Chess(before);
      let played;
      try { played = next.move({from:move.from,to:move.to,promotion:move.promotion || "q"}); }
      catch {
        setLiveBotBusy(false);
        return;
      }
      const nextMoves = [...(Array.isArray(selectedLiveGame.moves) ? selectedLiveGame.moves : []), played.san];
      const update = await supabase.from("live_games").update({
        fen: next.fen(),
        moves: nextMoves,
        pgn: next.pgn(),
        last_move: {from:played.from,to:played.to,san:played.san,color:played.color}
      }).eq("id",selectedLiveGame.id)
        .eq("position_version",selectedLiveGame.position_version)
        .select("id")
        .maybeSingle();
      setLiveBotBusy(false);
      if (update.error) setLiveBotMessage("Bot move failed: " + update.error.message);
      else if (!update.data) setLiveBotMessage("The board changed before the bot moved. Waiting for the latest position.");
      else setLiveBotMessage("Admin bot played " + played.san + ".");
    },650);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  },[page,isAdmin,user,selectedLiveGame,liveBotEnabledGameId,liveBotLevel,liveBotColor]);
  let spectatorPosition = new Chess();
  if (selectedLiveGame?.fen) {
    try { spectatorPosition.load(selectedLiveGame.fen); } catch {}
  }
  const spectatorMoves = Array.isArray(selectedLiveGame?.moves) ? selectedLiveGame.moves : [];
  const board = game.board();
  const multiPlayerMode = activeArcadeMode?.group === "Multiplayer";
  const teamMode = activeArcadeMode?.group === "Teams";
  const fourPlayerMode = multiPlayerMode || teamMode;
  const lastMove = game.history({verbose:true}).at(-1);
  const moveHistory = game.history();

  return <div className="shell">
    <header className="header">
      <button className="logo" onClick={() => setPage("home")}><span>♞</span> ChessGoated</button>{isAdmin && <span className="admin-account-indicator">ADMIN</span>}
      <nav><button onClick={() => setPage("home")}>Home</button><button onClick={() => setPage("bots")}>Play bots</button><button onClick={() => setPage("arcade")}>Arcade modes</button><button onClick={() => setPage("live")}>Find games</button><button onClick={() => setPage("players")}>Players</button><button onClick={() => setPage("leaderboard")}>Leaderboard</button><button onClick={() => setPage("tutorial")}>Tutorial</button><button onClick={() => setPage("rules")}>Rules</button>{isAdmin && <button onClick={() => setPage("admin")}>Admin</button>}{user ? <button onClick={() => setPage("account")}>Account</button> : <><button onClick={() => {setAuthMode("signin");setAuthMessage("");setPage("login");}}>Log in</button><button onClick={() => {setAuthMode("signup");setAuthMessage("");setPage("signup");}}>Sign up</button></>}</nav>
    </header>
    <main>
      {page === "tutorial" && <section className="panel tutorial">
        <div className="eyebrow">BEGINNER TUTORIAL · LESSON {lesson+1} OF {lessons.length}</div>
        <div className="progress"><span style={{width:((lesson+1)/lessons.length*100)+"%"}} /></div>
        <div className="big-piece">♟</div><h1>{lessons[lesson][0]}</h1><p className="lead">{lessons[lesson][1]}</p>
        <div className="tip"><b>Quick reminder</b><p>You can replay these lessons any time from the Tutorial button.</p></div>
        <div className="actions">{lesson>0 && <button className="secondary" onClick={() => setLesson(lesson-1)}>Back</button>}{lesson<lessons.length-1 ? <button className="primary" onClick={() => setLesson(lesson+1)}>Next lesson</button> : <button className="primary" onClick={beginTutorial}>Finish tutorial</button>}</div>
      </section>}
      {page === "arcade" && <section className="wide arcade-page"><div className="eyebrow">ARCADE</div><h1>Game modes</h1><p className="lead">Pick a mode and try it out against bots.</p><div className="arcade-groups">{["Solo chaos","Multiplayer","Teams"].map(group=><section key={group}><h2>{group}</h2><div className="arcade-grid">{arcadeModes.filter(mode=>mode.group===group).map(mode=><article key={mode.name}><small>{mode.players} players</small><h3>{mode.name}</h3><p>{mode.description}</p><button className="secondary full arcade-play-button" onClick={()=>startArcadeBotPractice(mode)}>Practice</button></article>)}</div></section>)}</div></section>}
      {page === "home" && <section className="hero">
        <div className="eyebrow">A FRIENDLY PLACE TO LEARN CHESS</div><h1>Learn the game.<br/><span>Make your moves.</span></h1>
        <p className="lead">Start with the basics, practice against friendly bots, and improve one move at a time.</p>
        <div className="actions"><button className="primary" onClick={() => {setLesson(0);setPage("tutorial")}}>Start tutorial</button><button className="secondary" onClick={() => setPage("bots")}>Play a bot</button><button className="secondary" onClick={() => setPage("live")}>Watch live games</button></div>
        <div className="cards"><article><strong>♙</strong><h3>Beginner lessons</h3><p>Learn how each chess piece moves.</p></article><article><strong>♞</strong><h3>Friendly bots</h3><p>Start easy and work your way up.</p></article><article><strong>✦</strong><h3>Live games</h3><p>Watch other players' games and follow every move.</p></article></div>
        <section className="home-ratings"><div className="home-ratings-heading"><div><div className="eyebrow">YOUR COMPETITIVE RATINGS</div><h2>Your ELO</h2><p className="muted">Each format has its own rating. Bot games and chaos modes never change ELO.</p></div><button className="secondary" onClick={()=>setPage("leaderboard")}>Leaderboards</button></div>
          <div className="home-rating-grid">
            <button onClick={()=>{setLeaderboardPool("standard");setPage("leaderboard")}}><span>Goat Climb</span><strong>{myElo??"—"}</strong><small>Standard 1v1</small></button>
            {["bullet","blitz","rapid","team","multiplayer"].map(pool=>{const rating=modeRatings.find(item=>item.rating_pool===pool);const label={bullet:"Bullet",blitz:"Blitz",rapid:"Rapid",team:"Team",multiplayer:"Multiplayer"}[pool];return <button key={pool} onClick={()=>{setLeaderboardPool(pool);setPage("leaderboard")}}><span>{label}</span><strong>{rating?.elo??"—"}</strong><small>{pool==="bullet"?"1 + 0":pool==="blitz"?"3 + 0":pool==="rapid"?"10 + 0":pool==="team"?"Team formats":"3–8 player"}</small></button>})}
          </div>
        </section>
      </section>}
      {page === "bots" && <section className="wide"><div className="eyebrow">PRACTICE ROOM</div><h1>Choose your opponent</h1><p className="lead">New to chess? Start with Pawnie.</p><div className="bot-grid">{bots.map(item => <article className="bot-card" key={item.id}><div className="bot-icon">{item.id==="pawnie"?"♟":item.id==="knightley"?"♞":item.id==="bishop"?"♝":"♛"}</div><small>{item.level}</small><h2>{item.name}</h2><p>{item.detail}</p><button className="primary full" onClick={() => startGame(item.id)}>Play {item.name}</button></article>)}</div></section>}
      {page === "game" && <section className="game-layout"><div><div className="game-title"><div><div className="eyebrow">{activeArcadeMode ? "ARCADE BOT PRACTICE · UNRATED" : "BOT PRACTICE"}</div><h1>{activeArcadeMode ? activeArcadeMode.name : "You vs "+botDisplayName}</h1>{activeArcadeMode && <p className="muted">Practice preview · special mode rules are not active yet</p>}</div><button className="secondary" onClick={() => activeArcadeMode ? startArcadeBotPractice(activeArcadeMode) : startGame(bot)}>Restart</button></div><div className="board-frame"><div className="board-topline"><span>{teamMode ? "Team match" : multiPlayerMode ? "Free-for-all" : activeArcadeMode ? botDisplayName : (bots.find(item=>item.id===bot)?.name || "Opponent")}</span><span>{fourPlayerMode ? "14 × 14" : "Black"}</span></div>{fourPlayerMode ? <FourPlayerBoard roster={arcadeBotRoster} teamMode={teamMode}/> : <div className="board">{board.map((row,r)=>row.map((piece,c)=>{const square=String.fromCharCode(97+c)+(8-r);const isLastMove=lastMove&&(lastMove.from===square||lastMove.to===square);return <button key={square} aria-label={(piece?(piece.color==="w"?"White ":"Black ")+pieceNames[piece.type]+", ":"")+square} onClick={() => clickSquare(square)} className={"square "+((r+c)%2?"dark":"light")+(selected===square?" selected":"")+(targets.includes(square)?" target":"")+(isLastMove?" last-move":"")}>{piece && <span title={(piece.color==="w"?"White ":"Black ")+pieceNames[piece.type]} aria-label={(piece.color==="w"?"White ":"Black ")+pieceNames[piece.type]} className={piece.color==="w"?"white-piece":"black-piece"}>{icons[piece.color+piece.type]}</span>}{c===0&&<small>{8-r}</small>}{r===7&&<i>{String.fromCharCode(97+c)}</i>}</button>}))}</div>}<div className="board-topline board-bottomline"><span>{fourPlayerMode ? (teamMode ? "You · Team A" : "You · White") : "You"}</span><span>{teamMode ? "Team A vs Team B" : multiPlayerMode ? "Free-for-all" : "White"}</span></div></div>{pendingPromotion.length>0&&<div className="promotion-picker"><span>Choose a promotion</span>{pendingPromotion.map(move=><button key={move.promotion} onClick={()=>makePlayerMove(move)}>{icons["w"+move.promotion]}<small>{pieceNames[move.promotion]}</small></button>)}</div>}<p className="turn">{teamMode ? "Team board preview · separate armies for both teammates" : multiPlayerMode ? "Four-player board preview · four separate armies" : game.isGameOver()?"Game over":game.turn()==="w"?"Your turn · White":"Bot's turn · Black"}</p></div><aside className="coach">{isAdmin && <section className="admin-autoplayer-panel"><div className="eyebrow">ADMIN · MATCH AUTOPLAYER</div><h2>Autoplayer controls</h2><p className="muted">These controls stay beside the board during matches. Choose a side and bot strength, then toggle automatic moves.</p><label>Bot difficulty<select value={adminAutoLevel} onChange={event=>setAdminAutoLevel(event.target.value)}><option value="beginner">Beginner</option><option value="easy">Easy</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="expert">Expert</option><option value="grandmaster">Grandmaster</option></select></label><label>Control side<select value={adminAutoColor} onChange={event=>setAdminAutoColor(event.target.value)}><option value="w">White</option><option value="b">Black</option></select></label><button className={adminAutoEnabled?"admin-danger":"primary full"} onClick={()=>{setAdminAutoEnabled(value=>!value);setAdminAutoMessage("");}}>{adminAutoEnabled?"Disable autoplayer":"Enable autoplayer"}</button><small>{adminAutoEnabled ? (activeArcadeMode?.group==="Multiplayer" || activeArcadeMode?.group==="Teams") ? "This four-player preview does not have playable move logic yet." : "Enabled · moves automatically whenever "+(adminAutoColor==="w"?"White":"Black")+" is to move." : "Disabled · the match continues with its normal controls."}</small>{adminAutoMessage&&<small className="status">{adminAutoMessage}</small>}</section>}<div className="eyebrow">GAME COACH</div><h2>Keep learning</h2><p>{teamMode ? "You and your teammate each have your own king and pieces. Team A is top and bottom; Team B is left and right. This board is a preview, not a playable team match yet." : multiPlayerMode ? "Four separate armies on one larger board. This is a visual preview; multiplayer moves are not active yet." : hint}</p>{!fourPlayerMode && <button className="primary full" onClick={moveHint} disabled={game.isGameOver()||game.turn()!=="w"}>Suggest a move</button>}{activeArcadeMode && <div className="arcade-bot-roster"><h3>Practice roster</h3>{arcadeBotRoster.map(item=><div key={item.name}><strong>{item.name}</strong><span>{item.role}</span></div>)}<small>These bots fill the practice preview. The online room and mode-specific rules are not active yet.</small></div>}<div className="recent-moves"><h3>Moves</h3>{moveHistory.length===0?<p className="muted">The game has not started yet.</p>:<div className="recent-move-list">{Array.from({length:Math.ceil(moveHistory.length/2)},(_,index)=><div key={index}><span>{index+1}.</span><b>{moveHistory[index*2]}</b><b>{moveHistory[index*2+1]||"—"}</b></div>)}</div>}</div><div className="tip"><b>Beginner tip</b><p>Try to control the middle and keep your pieces protected.</p></div><button className="text-button" onClick={() => setPage("bots")}>Choose another bot</button></aside></section>}
      {page === "admin" && <AdminPanel supabase={supabase} user={user} onStartBot={startGame} onLeaderboard={() => setPage("leaderboard")}/>}
      {page === "rules" && <section className="wide rules-page"><div className="eyebrow">CHESSGOATED COMMUNITY</div><h1>Fair-play rules</h1><p className="lead">Play honestly, respect other players, and keep ranked games fair.</p><div className="rules-grid"><article><h2>Play your own moves</h2><p>Do not use chess engines, outside assistance, move suggestions, or another person to choose moves during rated games unless the game mode explicitly allows it.</p></article><article><h2>No match manipulation</h2><p>Do not arrange fake wins, intentionally lose for rating changes, share accounts to influence results, or abuse matchmaking.</p></article><article><h2>Respect players</h2><p>No harassment, threats, hate speech, spam, impersonation, or attempts to disrupt another player's games.</p></article><article><h2>Keep accounts secure</h2><p>Do not exploit bugs, access other accounts, manipulate game data, or attempt to bypass a restriction.</p></article><article><h2>Fair-play reviews</h2><p>ChessGoated may review move patterns and available game telemetry. Automated signals are only indicators for review, not proof of cheating.</p></article><article><h2>Possible actions</h2><p>Confirmed violations may lead to a warning, game cancellation, temporary suspension, or permanent ban depending on severity.</p></article></div></section>}
      {page === "leaderboard" && <section className="wide leaderboard-page">
        <div className="eyebrow">CHESSGOATED RATINGS</div>
        <div className="leaderboard-heading"><div><h1>Leaderboard</h1><p className="lead">Separate rating pools keep standard chess, teams and multi-player chess fair.</p></div><button className="secondary" onClick={() => setPage("leaderboard")}>Refresh</button></div>
        <div className="rating-pool-tabs"><button className={leaderboardPool==="standard"?"active":""} onClick={()=>setLeaderboardPool("standard")}>Goat Climb</button><button className={leaderboardPool==="bullet"?"active":""} onClick={()=>setLeaderboardPool("bullet")}>Bullet</button><button className={leaderboardPool==="blitz"?"active":""} onClick={()=>setLeaderboardPool("blitz")}>Blitz</button><button className={leaderboardPool==="rapid"?"active":""} onClick={()=>setLeaderboardPool("rapid")}>Rapid</button><button className={leaderboardPool==="team"?"active":""} onClick={()=>setLeaderboardPool("team")}>Team ELO</button><button className={leaderboardPool==="multiplayer"?"active":""} onClick={()=>setLeaderboardPool("multiplayer")}>Multiplayer ELO</button></div>
        {leaderboardError && <p className="status">{leaderboardError}</p>}
        <div className="leaderboard-table">
          <div className="leaderboard-row leaderboard-head"><span>Rank</span><span>Player</span><span>ID</span><span>Rating</span><span>W / L / D</span><span>Games</span></div>
          {leaderboardLoading ? <p className="muted leaderboard-empty">Loading leaderboard...</p> : leaderboardRows.length===0 ? <p className="muted leaderboard-empty">No rated players yet. The board will fill as ranked games are recorded.</p> : leaderboardRows.map((row,index)=><div className={"leaderboard-row "+(user?.id===row.user_id?"my-rank":"")} key={row.user_id}>
            <span className="rank-number">{row.rank || index+1}</span>
            <button className="leader-player-button" onClick={()=>openPlayer(row.public_id)}><span className="player-avatar">{(row.display_name||row.username||"P").slice(0,1).toUpperCase()}</span><span className="leader-player"><b>{row.display_name || row.username || "Player"}</b>{row.username && row.display_name && <small>@{row.username}</small>}</span></button>
            <span className="rank-number">#{row.public_id}</span>
            <strong className="rating-number">{row.elo ?? 0}<small className="rank-subtitle">{getRank(row.elo||0).name}</small></strong>
            <span className="record-number"><b>{row.wins ?? 0}</b> / {row.losses ?? 0} / {row.draws ?? 0}</span>
            <span>{row.games_played ?? 0}</span>
          </div>)}
        </div>
        <p className="leaderboard-note">{({standard:"Goat Climb uses your standard 1v1 rating.",bullet:"Bullet uses 1 minute with no increment.",blitz:"Blitz uses 3 minutes with no increment.",rapid:"Rapid uses 10 minutes with no increment.",team:"Team ELO is separate and only changes after approved rated team matches.",multiplayer:"Multiplayer ELO is separate and only changes after approved classic multi-player matches."})[leaderboardPool]} Timed, team and multiplayer ratings are separate. Bot games and chaos modes never change any rating.</p>
      </section>}
      {page === "live" && <section className="wide live-page">
        <div className="eyebrow">SPECTATOR ROOM · LIVE UPDATES</div>
        <h1>Find a game</h1>
        <p className="lead">The Goat Climb · Hyper-Goat · Lightning Squares. Watch live games or train in the Bot Gauntlet.</p>
        {liveError && <p className="status">{liveError}</p>}
        <div className="matchmaking-filters"><label>Search player<input value={liveSearch} onChange={event=>setLiveSearch(event.target.value)} placeholder="Username..."/></label><label>Maximum rating gap<select value={rankRange} onChange={event=>setRankRange(event.target.value)}><option value="200">Within 200 ELO</option><option value="400">Within 400 ELO</option><option value="800">Within 800 ELO</option><option value="99999">Any rating</option></select></label></div><div className="live-layout">
          <aside className="live-list">
            <h2>Games in your range <span>{rankedLiveGames.length}</span></h2>
            {rankedLiveGames.length===0 ? <><p className="muted">{liveGames.length?"No games match your search and rating range.":"No active player games found."} Try the Bot Gauntlet instead.</p><button className="primary full" onClick={()=>startGame("intermediate",randomBotNames[Math.floor(Math.random()*randomBotNames.length)])}>No match? Play a random bot</button></> : rankedLiveGames.map(item=><button key={item.id} className={"live-game-card "+(selectedLiveGameId===item.id?"active":"")} onClick={()=>setSelectedLiveGameId(item.id)}>
              <strong>{item.white_username} {item.white_is_admin && <em className="admin-player-badge">ADMIN</em>} <small>vs</small> {item.black_username} {item.black_is_admin && <em className="admin-player-badge">ADMIN</em>}</strong>
              <span>{Array.isArray(item.moves)?item.moves.length:0} moves · Live</span>
            </button>)}
          </aside>
          <div className="live-view">
            {selectedLiveGame ? <>
              <div className="live-game-heading"><div><div className="eyebrow">NOW WATCHING</div><h2>{selectedLiveGame.white_username} {selectedLiveGame.white_is_admin && <em className="admin-player-badge">ADMIN</em>} vs {selectedLiveGame.black_username} {selectedLiveGame.black_is_admin && <em className="admin-player-badge">ADMIN</em>}</h2></div><span className="live-dot">LIVE</span></div>
              <div className="live-board-admin-layout"><div className="live-board-column"><ChessBoard position={spectatorPosition} labelPrefix="Spectated chess board"/></div>
              {isAdmin && user && <div className="admin-live-controls"><div><div className="eyebrow">ADMIN MATCH CONTROL</div><h3>Control either side</h3><p className="muted">Choose which color the bot plays for. This works on any active match, even when you are spectating. Turn it off whenever you want.</p></div><label>Bot difficulty<select value={liveBotLevel} onChange={event=>setLiveBotLevel(event.target.value)}><option value="beginner">Beginner</option><option value="easy">Easy</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="expert">Expert</option><option value="grandmaster">Grandmaster</option></select></label><label>Play as<select value={liveBotColor} onChange={event=>setLiveBotColor(event.target.value)}><option value="w">White · {selectedLiveGame.white_username}</option><option value="b">Black · {selectedLiveGame.black_username}</option></select></label><button className={liveBotEnabledGameId===selectedLiveGame.id?"admin-danger":"primary"} onClick={()=>{setLiveBotEnabledGameId(liveBotEnabledGameId===selectedLiveGame.id?null:selectedLiveGame.id);setLiveBotMessage("");}}>{liveBotEnabledGameId===selectedLiveGame.id?"Turn bot off":"Turn bot on"}</button><span className="muted">{liveBotBusy?"Bot is choosing a move…":liveBotMessage || (liveBotEnabledGameId===selectedLiveGame.id?"Bot enabled for "+(liveBotColor==="w"?"White":"Black")+". It moves when that side is to play.":"Bot is off.")}</span><small className="admin-note">Bot strengths are practice difficulty settings, not official FIDE ratings or a Stockfish engine.</small></div>}
              </div>
              <div className="move-history"><h3>Move history</h3>
                {spectatorMoves.length===0 ? <p className="muted">No moves have been played yet.</p> : <div className="move-list">{spectatorMoves.map((move,index)=><span key={index}><small>{Math.floor(index/2)+1}{index%2===0?"." : "..."}</small>{String(move)}</span>)}</div>}
              </div>
              <section className="game-comments">
                <div className="eyebrow">SPECTATOR CHAT</div><h3>Game comments</h3>
                <div className="game-comment-list">
                  {liveComments.length===0?<p className="muted">No comments yet. Keep it friendly.</p>:liveComments.map(comment=><article key={comment.id}><b>{comment.username}</b><span>{comment.body}</span><small>{new Date(comment.created_at).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}</small></article>)}
                </div>
                {user ? <form onSubmit={postGameComment}><input value={commentDraft} onChange={event=>setCommentDraft(event.target.value)} maxLength="280" placeholder="Write a respectful comment..." aria-label="Game comment"/><button className="primary" disabled={commentBusy||!commentDraft.trim()}>Send</button></form>:<p className="muted">Log in to comment.</p>}
                {commentMessage&&<p className="status">{commentMessage}</p>}
                <small className="muted">The filter checks comments before sending. Links, spam, and inappropriate language are rejected and never appear in chat.</small>
              </section>
            </> : <div className="empty-live"><div>♟</div><h2>No game selected</h2><p>Choose a live game from the list to watch its board and moves.</p></div>}
          </div>
        </div>
      </section>}
      {["account","login","signup"].includes(page) && <section className="wide account-page">
        <div className="eyebrow">CHESSGOATED ACCOUNT</div>
        {!user ? <div className="panel account auth-panel">
          <div className="auth-tabs"><button type="button" className={authMode==="signin"?"active":""} onClick={()=>{setAuthMode("signin");setAuthMessage("");setPage("login");}}>Log in</button><button type="button" className={authMode==="signup"?"active":""} onClick={()=>{setAuthMode("signup");setAuthMessage("");setPage("signup");}}>Sign up</button></div>
          <h1>{authMode==="signin"?"Welcome back":"Create your account"}</h1>
          <p className="lead">{authMode==="signin"?"Log in to continue playing and track your chess progress.":"Create a free account to save your profile, games, and rating."}</p>
          <form onSubmit={authSubmit}>
            <label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="email"/></label>
            <label>Password<input type="password" minLength="6" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete={authMode==="signin"?"current-password":"new-password"}/></label>
            <button className="primary full">{authMode==="signin"?"Sign in":"Create account"}</button>
          </form>
          <button type="button" className="text-button" onClick={() => {setAuthMessage("");setAuthMode(authMode==="signin"?"signup":"signin");setPage(authMode==="signin"?"signup":"login");}}>{authMode==="signin"?"Don't have an account? Sign up":"Already have an account? Log in"}</button>
          {authMessage&&<p className="status">{authMessage}</p>}
          {!supabase&&<p className="status">Supabase keys have not been added yet.</p>}
        </div> : <>
          {profileLoading ? <p className="muted">Loading your account...</p> : profile && <>
            <div className="account-overview">
              <div className="account-identity">
                <div className="account-avatar">{profile.avatar_url?<img src={profile.avatar_url} alt="Your avatar"/>:(profile.display_name||profile.username||user.email||"P").slice(0,1).toUpperCase()}</div>
                <div><h1>{profile.display_name || profile.username || "Your chess profile"}</h1><p>@{profile.username || "choose-a-username"} · Player ID <strong>#{profile.public_id}</strong></p></div>
              </div>
              <div className="account-stats">
                <div><strong>{profile.elo}</strong><span>Rating</span></div><div><strong>{getRank(profile.elo||0).name}</strong><span>Goat rank</span></div><div><strong>{profile.wins}</strong><span>Wins</span></div><div><strong>{profile.games_played}</strong><span>Games</span></div><div><strong>{profile.peak_elo}</strong><span>Peak rating</span></div>
              </div>
              <div className="account-actions"><button className="secondary" onClick={()=>openPlayer(profile.public_id)}>View public profile</button><button className="text-button" onClick={() => supabase?.auth.signOut()}>Sign out</button></div>
              <div className="mode-rating-summary"><h3>Other rating pools</h3><div>{["bullet","blitz","rapid","team","multiplayer"].map(pool=>{const rating=modeRatings.find(item=>item.rating_pool===pool);const label={bullet:"Bullet ELO",blitz:"Blitz ELO",rapid:"Rapid ELO",team:"Team ELO",multiplayer:"Multiplayer ELO"}[pool];return <article key={pool}><span>{label}</span><strong>{rating?.elo??"—"}</strong><small>{rating?rating.wins+"W · "+rating.losses+"L · "+rating.draws+"D":"No rated games yet"}</small></article>;})}</div></div>
            <div className="board-theme-unlocks"><div><div className="eyebrow">BOARD COLLECTION</div><h2>Board themes</h2><p className="muted">Unlock themes by climbing the Goat ranks.</p></div><div className="theme-unlock-grid">{boardThemes.map(theme=><article key={theme.name} className={profile.elo>=theme.min?"theme-unlocked":"theme-locked"}><strong>{theme.name}</strong><span>{profile.elo>=theme.min?"Unlocked":"Locked"} · {theme.rank}</span></article>)}</div></div>
            </div>
            <div className="account-edit">
              <div><div className="eyebrow">PROFILE SETTINGS</div><h2>Edit your profile</h2><p className="muted">Your numeric Player ID never changes. Your username can be updated here.</p></div>
              <form onSubmit={saveProfile}>
                <label>Username<input value={profileUsername} onChange={e=>setProfileUsername(e.target.value)} minLength="3" maxLength="20" pattern="[A-Za-z0-9_]{3,20}" required/></label>
                <label>Display name<input value={profileDisplayName} onChange={e=>setProfileDisplayName(e.target.value)} maxLength="24" placeholder="How your name appears"/></label>
                <label>Profile picture URL<input type="url" value={profileAvatarUrl} onChange={e=>setProfileAvatarUrl(e.target.value)} placeholder="https://example.com/avatar.png"/></label>
                <button className="primary">Save profile</button>
              </form>
              {profileMessage&&<p className="status">{profileMessage}</p>}
            </div>
          </>}
          {!profile && !profileLoading && <p className="status">{profileMessage || "Your profile could not be loaded."}</p>}
        </>}
      </section>}
      {page === "players" && <section className="wide players-page">
        <div className="eyebrow">CHESSGOATED COMMUNITY</div><h1>Find players</h1>
        <p className="lead">Search by username, display name, or numeric Player ID.</p>
        <form className="people-search" onSubmit={searchPeople}>
          <input value={peopleQuery} onChange={e=>setPeopleQuery(e.target.value)} placeholder="Search players or enter an ID..." aria-label="Search players"/>
          <button className="primary">Search</button>
        </form>
        {peopleLoading&&<p className="muted">Searching...</p>}
        {peopleError&&<p className="status">{peopleError}</p>}
        <div className="people-results">
          {peopleResults.map(player=><button className="person-card" key={player.id} onClick={()=>openPlayer(player.public_id)}>
            <span className="player-avatar">{(player.display_name||player.username||"P").slice(0,1).toUpperCase()}</span>
            <span className="person-main"><strong>{player.display_name||player.username||"ChessGoated player"}</strong><small>@{player.username||"no-username"} · ID #{player.public_id}</small></span>
            <span className="person-rating">{getRank(player.elo||0).name}<br/>{player.elo??0} ELO</span><span className="person-arrow">→</span>
          </button>)}
        </div>
      </section>}
      {page === "profile" && <section className="wide player-page">
        {playerLoading ? <p className="muted">Loading player profile...</p> : viewedPlayer ? <>
          <div className="player-profile-head">
            <div className="account-avatar">{(viewedPlayer.display_name||viewedPlayer.username||"P").slice(0,1).toUpperCase()}</div>
            <div className="player-profile-title"><div className="eyebrow">PLAYER PROFILE · ID #{viewedPlayer.public_id}</div><h1>{viewedPlayer.display_name||viewedPlayer.username||"ChessGoated player"}</h1><p className="lead">@{viewedPlayer.username||"no-username"} · {getRank(viewedPlayer.elo||0).name}</p></div>
            <button className="secondary" onClick={()=>setPage("players")}>Back to players</button>
          </div>
          <div className="profile-stat-grid">
            <div><strong>{viewedPlayer.elo}</strong><span>Rating</span></div><div><strong>{viewedPlayer.peak_elo}</strong><span>Peak rating</span></div><div><strong>{viewedPlayer.wins}</strong><span>Wins</span></div><div><strong>{viewedPlayer.losses}</strong><span>Losses</span></div><div><strong>{viewedPlayer.draws}</strong><span>Draws</span></div><div><strong>{viewedPlayer.games_played}</strong><span>Ranked games</span></div>
          </div>
          <div className="profile-history">
            <div><div className="eyebrow">MATCH RECORD</div><h2>Recent ranked games</h2></div>
            {playerMatches.length===0 ? <p className="muted">No ranked games have been recorded for this player yet.</p> : <div className="history-list">{playerMatches.map(match=>{
              const isWhite=match.white_user_id===viewedPlayer.id;
              const won=(isWhite&&match.result==="white_win")||(!isWhite&&match.result==="black_win");
              const drawn=match.result==="draw";
              return <article className="history-item" key={match.id}>
                <div><strong>vs {match.opponentName}</strong><small>{match.opponentPublicId ? "Player ID #"+match.opponentPublicId : "Opponent"} · {new Date(match.created_at).toLocaleDateString()}</small></div>
                <span className={drawn?"draw-result":won?"win-result":"loss-result"}>{drawn?"Draw":won?"Win":"Loss"}</span>
                <details><summary>PGN</summary><code>{match.pgn||"No move record saved."}</code></details>
              </article>;
            })}</div>}
          </div>
          {user?.id===viewedPlayer.id&&<div className="profile-history">
            <div><div className="eyebrow">PRACTICE RECORD</div><h2>Bot games</h2></div>
            {playerBotGames.length===0?<p className="muted">No saved bot games yet.</p>:<div className="history-list">{playerBotGames.map(item=><article className="history-item" key={item.id}><div><strong>vs {item.opponent_type}</strong><small>{new Date(item.created_at).toLocaleDateString()} · {item.moves_count} half-moves</small></div><span>{item.result||"Completed"}</span><details><summary>PGN</summary><code>{item.pgn||"No move record saved."}</code></details></article>)}</div>}
          </div>}
        </> : <div className="panel"><h1>Player not found</h1><p className="muted">{playerError||"This Player ID doesn't exist."}</p><button className="primary" onClick={()=>setPage("players")}>Search players</button></div>}
      </section>}
    </main>
    <footer>ChessGoated · Learn at your own pace</footer>
  </div>;
}
