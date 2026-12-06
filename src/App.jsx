import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { supabase } from "./lib/supabaseClient";

const lessons = [
  ["Welcome to chess", "Chess is a two-player game. White moves first. Your goal is to checkmate the other king."],
  ["Meet the pieces", "Pawns move forward. Rooks move in straight lines. Bishops move diagonally. Knights move in an L-shape and jump over pieces. Queens move in straight or diagonal lines. Kings move one square."],
  ["Check and checkmate", "Check means your king is attacked, so you must respond. Checkmate means the king cannot escape and the game ends."],
  ["Ready to practice", "Take your time, protect your pieces, and look at what your opponent's last move changed. Now try a friendly bot game."]
];
const bots = [
  {id:"pawnie",name:"Pawnie",level:"Very easy",detail:"A gentle first opponent."},
  {id:"knightley",name:"Knightley",level:"Easy",detail:"Looks for simple captures."},
  {id:"bishop",name:"Bishop",level:"Medium",detail:"Pays attention to checks and captures."},
  {id:"grandmaster",name:"Grandmaster",level:"Challenge",detail:"A tougher practice challenge."}
];
const icons = {wk:"♔",wq:"♕",wr:"♖",wb:"♗",wn:"♘",wp:"♙",bk:"♚",bq:"♛",br:"♜",bb:"♝",bn:"♞",bp:"♟"};
const values = {p:1,n:3,b:3,r:5,q:9,k:100};
const pieceNames = {p:"Pawn",n:"Knight",b:"Bishop",r:"Rook",q:"Queen",k:"King"};

function botMove(game, level) {
  const moves = game.moves({verbose:true});
  if (!moves.length) return null;
  if (level === "pawnie") return moves[Math.floor(Math.random()*moves.length)];
  const ranked = moves.map(move => {
    let score = Math.random() * (level === "knightley" ? 3 : 0.8);
    if (move.captured) score += values[move.captured] * 1.5;
    if (move.promotion) score += 8;
    const copy = new Chess(game.fen());
    copy.move(move);
    if (copy.isCheck()) score += 2;
    if (copy.isCheckmate()) score += 1000;
    return {move,score};
  }).sort((a,b) => b.score-a.score);
  const count = level === "knightley" ? Math.min(4,ranked.length) : level === "bishop" ? Math.min(2,ranked.length) : 1;
  return ranked[Math.floor(Math.random()*count)].move;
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
  const routePages = {"/":"home","/tutorial":"tutorial","/play":"bots","/play/bot":"game","/live":"live","/leaderboard":"leaderboard","/account":"account"};
  const pageRoutes = {home:"/",tutorial:"/tutorial",bots:"/play",game:"/play/bot",live:"/live",leaderboard:"/leaderboard",account:"/account"};
  const pageFromPath = () => routePages[window.location.pathname] || (localStorage.getItem("cg-tutorial-done") ? "home" : "tutorial");
  const [page,setPageState] = useState(pageFromPath);
  const setPage = (nextPage) => {
    setPageState(nextPage);
    const nextPath = pageRoutes[nextPage] || "/";
    if (window.location.pathname !== nextPath) window.history.pushState({}, "", nextPath);
  };
  const [lesson,setLesson] = useState(0);
  const [game,setGame] = useState(() => new Chess());
  const [bot,setBot] = useState("pawnie");
  const [selected,setSelected] = useState(null);
  const [targets,setTargets] = useState([]);
  const [pendingPromotion,setPendingPromotion] = useState([]);
  const [hint,setHint] = useState("");
  const [user,setUser] = useState(null);
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [authMode,setAuthMode] = useState("signin");
  const [authMessage,setAuthMessage] = useState("");
  const [liveGames,setLiveGames] = useState([]);
  const [selectedLiveGameId,setSelectedLiveGameId] = useState(null);
  const [liveError,setLiveError] = useState("");
  const [leaderboardRows,setLeaderboardRows] = useState([]);
  const [leaderboardLoading,setLeaderboardLoading] = useState(false);
  const [leaderboardError,setLeaderboardError] = useState("");

  useEffect(() => {
    const handleBack = () => setPageState(pageFromPath());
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
    if (page !== "live") return;
    if (!supabase) {
      setLiveError("Live games need the Supabase connection.");
      return;
    }
    let active = true;
    const refresh = async () => {
      const {data,error} = await supabase
        .from("live_games")
        .select("id,white_username,black_username,status,fen,moves,created_at,updated_at")
        .eq("status","playing")
        .order("updated_at",{ascending:false})
        .limit(50);
      if (!active) return;
      if (error) {
        setLiveError(error.message);
        return;
      }
      setLiveError("");
      const rows = data || [];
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
    if (page !== "leaderboard") return;
    if (!supabase) {
      setLeaderboardError("Supabase is not connected. Check the Render environment settings.");
      return;
    }
    let active = true;
    setLeaderboardLoading(true);
    supabase.from("leaderboard")
      .select("user_id,username,display_name,avatar_url,elo,peak_elo,wins,losses,draws,games_played,rank")
      .order("rank",{ascending:true})
      .limit(100)
      .then(({data,error}) => {
        if (!active) return;
        setLeaderboardLoading(false);
        if (error) { setLeaderboardError(error.message); return; }
        setLeaderboardError("");
        setLeaderboardRows(data || []);
      });
    return () => { active = false; };
  },[page]);

  useEffect(() => {
    if (page !== "game" || game.turn() !== "b" || game.isGameOver()) return;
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
  },[game,page,bot]);

  function beginTutorial() {
    localStorage.setItem("cg-tutorial-done","yes");
    setPage("home");
  }

  function startGame(id) {
    setBot(id);
    setGame(new Chess());
    setSelected(null);
    setTargets([]);
    setPendingPromotion([]);
    setHint("You are White. Click one of your pieces to see where it can move.");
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

  async function authSubmit(event) {
    event.preventDefault();
    if (!supabase) {
      setAuthMessage("Supabase is not connected yet. Add the project URL and publishable key.");
      return;
    }
    const result = authMode === "signup"
      ? await supabase.auth.signUp({email,password})
      : await supabase.auth.signInWithPassword({email,password});
    setAuthMessage(result.error?.message || (authMode === "signup" ? "Account created. Check your email if confirmation is enabled." : "Signed in!"));
  }

  const selectedLiveGame = liveGames.find(item=>item.id===selectedLiveGameId) || null;
  let spectatorPosition = new Chess();
  if (selectedLiveGame?.fen) {
    try { spectatorPosition.load(selectedLiveGame.fen); } catch {}
  }
  const spectatorMoves = Array.isArray(selectedLiveGame?.moves) ? selectedLiveGame.moves : [];
  const board = game.board();
  const lastMove = game.history({verbose:true}).at(-1);
  const moveHistory = game.history();

  return <div className="shell">
    <header className="header">
      <button className="logo" onClick={() => setPage("home")}><span>♞</span> ChessGoated</button>
      <nav><button onClick={() => setPage("home")}>Home</button><button onClick={() => setPage("bots")}>Play bots</button><button onClick={() => setPage("live")}>Live games</button><button onClick={() => setPage("leaderboard")}>Leaderboard</button><button onClick={() => setPage("tutorial")}>Tutorial</button><button onClick={() => setPage("account")}>{user ? "Account" : "Sign in"}</button></nav>
    </header>
    <main>
      {page === "tutorial" && <section className="panel tutorial">
        <div className="eyebrow">BEGINNER TUTORIAL · LESSON {lesson+1} OF {lessons.length}</div>
        <div className="progress"><span style={{width:((lesson+1)/lessons.length*100)+"%"}} /></div>
        <div className="big-piece">♟</div><h1>{lessons[lesson][0]}</h1><p className="lead">{lessons[lesson][1]}</p>
        <div className="tip"><b>Quick reminder</b><p>You can replay these lessons any time from the Tutorial button.</p></div>
        <div className="actions">{lesson>0 && <button className="secondary" onClick={() => setLesson(lesson-1)}>Back</button>}{lesson<lessons.length-1 ? <button className="primary" onClick={() => setLesson(lesson+1)}>Next lesson</button> : <button className="primary" onClick={beginTutorial}>Finish tutorial</button>}</div>
      </section>}
      {page === "home" && <section className="hero">
        <div className="eyebrow">A FRIENDLY PLACE TO LEARN CHESS</div><h1>Learn the game.<br/><span>Make your moves.</span></h1>
        <p className="lead">Start with the basics, practice against friendly bots, and improve one move at a time.</p>
        <div className="actions"><button className="primary" onClick={() => {setLesson(0);setPage("tutorial")}}>Start tutorial</button><button className="secondary" onClick={() => setPage("bots")}>Play a bot</button><button className="secondary" onClick={() => setPage("live")}>Watch live games</button></div>
        <div className="cards"><article><strong>♙</strong><h3>Beginner lessons</h3><p>Learn how each chess piece moves.</p></article><article><strong>♞</strong><h3>Friendly bots</h3><p>Start easy and work your way up.</p></article><article><strong>✦</strong><h3>Live games</h3><p>Watch other players' games and follow every move.</p></article></div>
      </section>}
      {page === "bots" && <section className="wide"><div className="eyebrow">PRACTICE ROOM</div><h1>Choose your opponent</h1><p className="lead">New to chess? Start with Pawnie.</p><div className="bot-grid">{bots.map(item => <article className="bot-card" key={item.id}><div className="bot-icon">{item.id==="pawnie"?"♟":item.id==="knightley"?"♞":item.id==="bishop"?"♝":"♛"}</div><small>{item.level}</small><h2>{item.name}</h2><p>{item.detail}</p><button className="primary full" onClick={() => startGame(item.id)}>Play {item.name}</button></article>)}</div></section>}
      {page === "game" && <section className="game-layout"><div><div className="game-title"><div><div className="eyebrow">BOT PRACTICE</div><h1>You vs {bots.find(item=>item.id===bot)?.name}</h1></div><button className="secondary" onClick={() => startGame(bot)}>Restart</button></div><div className="board-frame"><div className="board-topline"><span>{bots.find(item=>item.id===bot)?.name || "Opponent"}</span><span>Black</span></div><div className="board">{board.map((row,r)=>row.map((piece,c)=>{const square=String.fromCharCode(97+c)+(8-r);const isLastMove=lastMove&&(lastMove.from===square||lastMove.to===square);return <button key={square} aria-label={(piece?(piece.color==="w"?"White ":"Black ")+pieceNames[piece.type]+", ":"")+square} onClick={() => clickSquare(square)} className={"square "+((r+c)%2?"dark":"light")+(selected===square?" selected":"")+(targets.includes(square)?" target":"")+(isLastMove?" last-move":"")}>{piece && <span title={(piece.color==="w"?"White ":"Black ")+pieceNames[piece.type]} aria-label={(piece.color==="w"?"White ":"Black ")+pieceNames[piece.type]} className={piece.color==="w"?"white-piece":"black-piece"}>{icons[piece.color+piece.type]}</span>}{c===0&&<small>{8-r}</small>}{r===7&&<i>{String.fromCharCode(97+c)}</i>}</button>}))}</div><div className="board-topline board-bottomline"><span>You</span><span>White</span></div></div>{pendingPromotion.length>0&&<div className="promotion-picker"><span>Choose a promotion</span>{pendingPromotion.map(move=><button key={move.promotion} onClick={()=>makePlayerMove(move)}>{icons["w"+move.promotion]}<small>{pieceNames[move.promotion]}</small></button>)}</div>}<p className="turn">{game.isGameOver()?"Game over":game.turn()==="w"?"Your turn · White":"Bot's turn · Black"}</p></div><aside className="coach"><div className="eyebrow">GAME COACH</div><h2>Keep learning</h2><p>{hint}</p><button className="primary full" onClick={moveHint} disabled={game.isGameOver()||game.turn()!=="w"}>Suggest a move</button><div className="recent-moves"><h3>Moves</h3>{moveHistory.length===0?<p className="muted">The game has not started yet.</p>:<div className="recent-move-list">{Array.from({length:Math.ceil(moveHistory.length/2)},(_,index)=><div key={index}><span>{index+1}.</span><b>{moveHistory[index*2]}</b><b>{moveHistory[index*2+1]||"—"}</b></div>)}</div>}</div><div className="tip"><b>Beginner tip</b><p>Try to control the middle and keep your pieces protected.</p></div><button className="text-button" onClick={() => setPage("bots")}>Choose another bot</button></aside></section>}
      {page === "leaderboard" && <section className="wide leaderboard-page">
        <div className="eyebrow">CHESSGOATED RATINGS</div>
        <div className="leaderboard-heading"><div><h1>Leaderboard</h1><p className="lead">See how players stack up by rating.</p></div><button className="secondary" onClick={() => setPage("leaderboard")}>Refresh</button></div>
        {leaderboardError && <p className="status">{leaderboardError}</p>}
        <div className="leaderboard-table">
          <div className="leaderboard-row leaderboard-head"><span>Rank</span><span>Player</span><span>Rating</span><span>W / L / D</span><span>Games</span></div>
          {leaderboardLoading ? <p className="muted leaderboard-empty">Loading leaderboard...</p> : leaderboardRows.length===0 ? <p className="muted leaderboard-empty">No rated players yet. The board will fill as ranked games are recorded.</p> : leaderboardRows.map((row,index)=><div className={"leaderboard-row "+(user?.id===row.user_id?"my-rank":"")} key={row.user_id}>
            <span className="rank-number">{row.rank || index+1}</span>
            <span className="leader-player"><span className="player-avatar">{(row.display_name||row.username||"P").slice(0,1).toUpperCase()}</span><span><b>{row.display_name || row.username || "Player"}</b>{row.username && row.display_name && <small>@{row.username}</small>}</span></span>
            <strong className="rating-number">{row.elo ?? 0}</strong>
            <span className="record-number"><b>{row.wins ?? 0}</b> / {row.losses ?? 0} / {row.draws ?? 0}</span>
            <span>{row.games_played ?? 0}</span>
          </div>)}
        </div>
        <p className="leaderboard-note">Ratings start at 0. Only recorded rated matches affect ELO.</p>
      </section>}
      {page === "live" && <section className="wide live-page">
        <div className="eyebrow">SPECTATOR ROOM · LIVE UPDATES</div>
        <h1>Live games</h1>
        <p className="lead">Watch games in progress and see each move as it happens.</p>
        {liveError && <p className="status">{liveError}</p>}
        <div className="live-layout">
          <aside className="live-list">
            <h2>Games in progress <span>{liveGames.length}</span></h2>
            {liveGames.length===0 ? <p className="muted">{supabase?"No live games right now. When players start public games, they'll appear here.":"Connect Supabase to load live games."}</p> : liveGames.map(item=><button key={item.id} className={"live-game-card "+(selectedLiveGameId===item.id?"active":"")} onClick={()=>setSelectedLiveGameId(item.id)}>
              <strong>{item.white_username} <small>vs</small> {item.black_username}</strong>
              <span>{Array.isArray(item.moves)?item.moves.length:0} moves · Live</span>
            </button>)}
          </aside>
          <div className="live-view">
            {selectedLiveGame ? <>
              <div className="live-game-heading"><div><div className="eyebrow">NOW WATCHING</div><h2>{selectedLiveGame.white_username} vs {selectedLiveGame.black_username}</h2></div><span className="live-dot">LIVE</span></div>
              <ChessBoard position={spectatorPosition} labelPrefix="Spectated chess board"/>
              <div className="move-history"><h3>Move history</h3>
                {spectatorMoves.length===0 ? <p className="muted">No moves have been played yet.</p> : <div className="move-list">{spectatorMoves.map((move,index)=><span key={index}><small>{Math.floor(index/2)+1}{index%2===0?"." : "..."}</small>{String(move)}</span>)}</div>}
              </div>
            </> : <div className="empty-live"><div>♟</div><h2>No game selected</h2><p>Choose a live game from the list to watch its board and moves.</p></div>}
          </div>
        </div>
      </section>}
      {page === "account" && <section className="panel account"><div className="eyebrow">CHESSGOATED ACCOUNT</div><h1>{user?"You're signed in":authMode==="signin"?"Welcome back":"Create an account"}</h1>{user ? <><p className="lead">{user.email}</p><button className="secondary" onClick={() => supabase?.auth.signOut()}>Sign out</button></> : <><p className="lead">Accounts will use the separate ChessGoated Supabase project.</p><form onSubmit={authSubmit}><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" minLength="6" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="primary full">Continue</button></form><button className="text-button" onClick={() => setAuthMode(authMode==="signin"?"signup":"signin")}>{authMode==="signin"?"Need an account? Sign up":"Already registered? Sign in"}</button>{authMessage&&<p className="status">{authMessage}</p>}{!supabase&&<p className="status">Supabase keys have not been added yet.</p>}</>}</section>}
    </main>
    <footer>ChessGoated · Learn at your own pace</footer>
  </div>;
}
