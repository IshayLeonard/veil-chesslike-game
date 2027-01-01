import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Home, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import {
  AIDifficulty,
  BoardEffect,
  Coord,
  FormationPreset,
  GameMode,
  GameState,
  LegalMove,
  PlayerColor,
  StoredStats,
} from './game/types';
import {
  applyPresetToTeam,
  createInitialGame,
  executeMove,
  executeShroud,
  getAllLegalMoves,
  getLegalMovesForPiece,
  getPieceAt,
  getSnareRow,
  otherPlayer,
  passTurnStunned,
} from './game/engine';
import { chooseAIMove, pickAISetup } from './game/ai';
import { sound } from './game/sound';
import { TitleScreen } from './components/TitleScreen';
import { BoardView } from './components/BoardView';
import { GameSidebar } from './components/GameSidebar';
import { RulesDrawer } from './components/RulesDrawer';

const STATS_KEY = 'veil_stats_v1';

const DEFAULT_STATS: StoredStats = {
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  fastestWinTurns: null,
  surpriseReveals: 0,
  snaresSprung: 0,
};

function loadStats(): StoredStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<StoredStats>;
    return {
      gamesPlayed: Number(parsed.gamesPlayed) || 0,
      wins: Number(parsed.wins) || 0,
      losses: Number(parsed.losses) || 0,
      fastestWinTurns:
        typeof parsed.fastestWinTurns === 'number'
          ? parsed.fastestWinTurns
          : null,
      surpriseReveals: Number(parsed.surpriseReveals) || 0,
      snaresSprung: Number(parsed.snaresSprung) || 0,
    };
  } catch {
    return DEFAULT_STATS;
  }
}

function saveStats(stats: StoredStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

let effectSeq = 1;

export default function App() {
  const [mode, setMode] = useState<GameMode>('ai');
  const [difficulty, setDifficulty] = useState<AIDifficulty>('clever');
  const [stats, setStats] = useState<StoredStats>(() => loadStats());
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [rulesOpen, setRulesOpen] = useState(false);

  const [game, setGame] = useState<GameState>(() =>
    createInitialGame('ai', 'clever', 'classic', 'vanguard'),
  );
  const [inTitle, setInTitle] = useState(true);

  const [whitePreset, setWhitePreset] = useState<FormationPreset>('classic');
  const [blackPreset, setBlackPreset] = useState<FormationPreset>('vanguard');
  const [selectedCoord, setSelectedCoord] = useState<Coord | null>(null);
  const [setupSwapCoord, setSetupSwapCoord] = useState<Coord | null>(null);
  const [shroudMode, setShroudMode] = useState(false);
  const [shroudSelection, setShroudSelection] = useState<string[]>([]);
  const [effects, setEffects] = useState<BoardEffect[]>([]);
  const [recentlyRevealedId, setRecentlyRevealedId] = useState<string | null>(
    null,
  );
  const [aiThinking, setAiThinking] = useState(false);

  const aiTimerRef = useRef<number | null>(null);
  const effectTimersRef = useRef<number[]>([]);
  const recordedGameRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    for (const id of effectTimersRef.current) {
      window.clearTimeout(id);
    }
    effectTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const spawnEffect = useCallback(
    (type: BoardEffect['type'], coords: Coord[], durationMs = 950) => {
      const id = effectSeq++;
      setEffects((prev) => [...prev, { id, type, coords }]);
      const timer = window.setTimeout(() => {
        setEffects((prev) => prev.filter((e) => e.id !== id));
      }, durationMs);
      effectTimersRef.current.push(timer);
    },
    [],
  );

  const markJustRevealed = useCallback((pieceId: string) => {
    setRecentlyRevealedId(pieceId);
    const timer = window.setTimeout(() => {
      setRecentlyRevealedId((curr) => (curr === pieceId ? null : curr));
    }, 520);
    effectTimersRef.current.push(timer);
  }, []);

  const recordOutcome = useCallback(
    (finalState: GameState) => {
      if (recordedGameRef.current || finalState.phase !== 'GAME_OVER') return;
      recordedGameRef.current = true;
      setStats((prev) => {
        const revealedByHuman = finalState.history.filter(
          (h) => h.player === 'white' && Boolean(h.revealedType),
        ).length;
        const snaresHit = finalState.history.filter((h) => h.snareTriggered).length;
        const isHumanWin = finalState.winner === 'white';
        const isHumanLoss = !finalState.isDraw && !isHumanWin;
        const next: StoredStats = {
          gamesPlayed: prev.gamesPlayed + 1,
          wins: prev.wins + (isHumanWin ? 1 : 0),
          losses:
            finalState.mode === 'ai'
              ? prev.losses + (isHumanLoss ? 1 : 0)
              : prev.losses,
          fastestWinTurns:
            isHumanWin &&
            (prev.fastestWinTurns === null ||
              finalState.turnNumber < prev.fastestWinTurns)
              ? finalState.turnNumber
              : prev.fastestWinTurns,
          surpriseReveals: prev.surpriseReveals + revealedByHuman,
          snaresSprung: prev.snaresSprung + snaresHit,
        };
        saveStats(next);
        return next;
      });
    },
    [],
  );

  // A draw can also end the match on a Shroud or a pass, which don't go
  // through applyMoveResult, so record every finished match here too.
  // recordOutcome ignores repeat calls for the same match.
  useEffect(() => {
    if (game.phase === 'GAME_OVER') recordOutcome(game);
  }, [game, recordOutcome]);

  // Keyboard escape closes rules or cancels active selection / shroud mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (rulesOpen) setRulesOpen(false);
        else if (shroudMode) {
          setShroudMode(false);
          setShroudSelection([]);
        } else {
          setSelectedCoord(null);
          setSetupSwapCoord(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rulesOpen, shroudMode]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    sound.setMuted(next);
  };

  const startNewMatch = useCallback(
    (nextMode: GameMode = mode, nextDiff: AIDifficulty = difficulty) => {
      clearTimers();
      recordedGameRef.current = false;
      setAiThinking(false);
      setSelectedCoord(null);
      setSetupSwapCoord(null);
      setShroudMode(false);
      setShroudSelection([]);
      setEffects([]);
      setRecentlyRevealedId(null);

      const aiSetup = pickAISetup(nextDiff);
      const bPreset: FormationPreset =
        nextMode === 'ai' ? aiSetup.preset : 'classic';
      setWhitePreset('classic');
      setBlackPreset(bPreset);

      const fresh = createInitialGame(nextMode, nextDiff, 'classic', bPreset);
      if (nextMode === 'ai') {
        fresh.snares = fresh.snares.map((s) =>
          s.owner === 'black' ? { ...s, col: aiSetup.snareCol } : s,
        );
      }

      setGame(fresh);
      setInTitle(false);
      sound.playSelect();
    },
    [clearTimers, difficulty, mode],
  );

  const handleReturnHome = () => {
    clearTimers();
    setAiThinking(false);
    setInTitle(true);
    setShroudMode(false);
    setShroudSelection([]);
    setSelectedCoord(null);
    setSetupSwapCoord(null);
  };

  // Current perspective viewer
  const viewer: PlayerColor =
    game.phase === 'SETUP'
      ? game.setupPlayer
      : game.mode === 'local'
        ? game.turn
        : 'white';

  const flipped = game.mode === 'local' && viewer === 'black';

  const selectedPiece = useMemo(() => {
    if (!selectedCoord || game.phase !== 'PLAYING') return null;
    return getPieceAt(game.pieces, selectedCoord.row, selectedCoord.col) ?? null;
  }, [game.phase, game.pieces, selectedCoord]);

  const legalMoves: LegalMove[] = useMemo(() => {
    if (
      game.phase !== 'PLAYING' ||
      shroudMode ||
      !selectedPiece ||
      selectedPiece.owner !== viewer ||
      game.turn !== viewer ||
      aiThinking
    ) {
      return [];
    }
    return getLegalMovesForPiece(selectedPiece, game.pieces);
  }, [aiThinking, game.phase, game.pieces, game.turn, selectedPiece, shroudMode, viewer]);

  const hasNoLegalMoves = useMemo(() => {
    if (game.phase !== 'PLAYING' || game.turn !== viewer) return false;
    return getAllLegalMoves(game.pieces, viewer).length === 0;
  }, [game.phase, game.pieces, game.turn, viewer]);

  // Apply a move execution result & trigger sounds/animations/pass curtain
  const applyMoveResult = useCallback(
    (result: ReturnType<typeof executeMove>, wasAIMove: boolean) => {
      if (result.effectCoords.reveal) {
        spawnEffect('reveal', [result.effectCoords.reveal], 700);
        const revealedPiece = getPieceAt(
          result.state.pieces,
          result.effectCoords.reveal.row,
          result.effectCoords.reveal.col,
        );
        if (revealedPiece) markJustRevealed(revealedPiece.id);
      }
      if (result.effectCoords.snare) {
        spawnEffect('snare', [result.effectCoords.snare], 850);
      }
      if (result.effectCoords.swap) {
        spawnEffect('smoke', result.effectCoords.swap, 850);
      }
      if (result.effectCoords.capture && !result.effectCoords.reveal) {
        spawnEffect('capture', [result.effectCoords.capture], 320);
      }

      if (result.state.phase === 'GAME_OVER') {
        const humanWon =
          result.state.mode === 'ai'
            ? result.state.winner === 'white'
            : true;
        if (result.state.isDraw) {
          // No fanfare for a draw
        } else if (humanWon) sound.playVictory();
        else sound.playDefeat();
        recordOutcome(result.state);
      } else if (result.snaredNow) {
        sound.playSnare();
      } else if (result.isSwap) {
        sound.playSwap();
      } else if (result.revealedNow) {
        sound.playReveal();
      } else if (result.capturedNow) {
        sound.playCapture();
      } else if (result.state.checkPlayers[result.state.turn]) {
        sound.playCheck();
      } else {
        sound.playMove();
      }

      // In Pass & Play, show privacy curtain before handing device to next player
      if (
        result.state.mode === 'local' &&
        result.state.phase === 'PLAYING' &&
        !wasAIMove
      ) {
        setGame({
          ...result.state,
          phase: 'PASS_CURTAIN',
          nextPhaseAfterCurtain: 'PLAYING',
        });
      } else {
        setGame(result.state);
      }

      setSelectedCoord(null);
      setShroudMode(false);
      setShroudSelection([]);
    },
    [markJustRevealed, recordOutcome, spawnEffect],
  );

  // Schedule AI turn when playing vs AI and it's Black's turn
  useEffect(() => {
    if (
      inTitle ||
      game.mode !== 'ai' ||
      game.phase !== 'PLAYING' ||
      game.turn !== 'black'
    ) {
      return;
    }

    setAiThinking(true);
    const delay = 650 + Math.floor(Math.random() * 320);
    aiTimerRef.current = window.setTimeout(() => {
      aiTimerRef.current = null;
      const decision = chooseAIMove(game, 'black', game.difficulty);
      setAiThinking(false);

      if (decision.type === 'pass') {
        setGame((curr) => passTurnStunned(curr));
        return;
      }

      if (decision.type === 'shroud') {
        const res = executeShroud(
          game,
          decision.pieceAId,
          decision.pieceBId,
          decision.doSwap,
        );
        spawnEffect('smoke', res.coords, 1150);
        sound.playShroud();
        setGame(res.state);
        return;
      }

      const result = executeMove(game, decision.move);
      applyMoveResult(result, true);
    }, delay);

    return () => {
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
      setAiThinking(false);
    };
  }, [applyMoveResult, game, inTitle, spawnEffect]);

  const handleSelectPreset = (preset: FormationPreset) => {
    sound.playSelect();
    setSetupSwapCoord(null);
    if (game.setupPlayer === 'white') setWhitePreset(preset);
    else setBlackPreset(preset);

    setGame((curr) => ({
      ...curr,
      pieces: applyPresetToTeam(curr.pieces, curr.setupPlayer, preset),
    }));
  };

  const handleConfirmSetup = () => {
    sound.playReveal();
    setSetupSwapCoord(null);
    if (game.mode === 'local' && game.setupPlayer === 'white') {
      setGame((curr) => ({
        ...curr,
        setupPlayer: 'black',
        phase: 'PASS_CURTAIN',
        nextPhaseAfterCurtain: 'SETUP',
      }));
      return;
    }

    if (game.mode === 'local' && game.setupPlayer === 'black') {
      setGame((curr) => ({
        ...curr,
        turn: 'white',
        phase: 'PASS_CURTAIN',
        nextPhaseAfterCurtain: 'PLAYING',
      }));
      return;
    }

    setGame((curr) => ({
      ...curr,
      phase: 'PLAYING',
      turn: 'white',
    }));
  };

  const handleSquareClick = (coord: Coord) => {
    if (game.phase === 'SETUP') {
      const sp = game.setupPlayer;
      const snareRow = getSnareRow(sp);

      // Reposition hidden snare anywhere on own middle row
      if (coord.row === snareRow) {
        sound.playSelect();
        setGame((curr) => ({
          ...curr,
          snares: curr.snares.map((s) =>
            s.owner === sp ? { ...s, col: coord.col, triggered: false } : s,
          ),
        }));
        return;
      }

      // Swap any two of own veiled (non-Crown) pieces
      const clicked = getPieceAt(game.pieces, coord.row, coord.col);
      if (!clicked || clicked.owner !== sp || clicked.type === 'crown') return;

      if (!setupSwapCoord) {
        sound.playSelect();
        setSetupSwapCoord(coord);
        return;
      }

      if (
        setupSwapCoord.row === coord.row &&
        setupSwapCoord.col === coord.col
      ) {
        setSetupSwapCoord(null);
        return;
      }

      const first = getPieceAt(
        game.pieces,
        setupSwapCoord.row,
        setupSwapCoord.col,
      );
      if (!first) {
        setSetupSwapCoord(null);
        return;
      }

      sound.playSwap();
      setGame((curr) => ({
        ...curr,
        pieces: curr.pieces.map((p) => {
          if (p.id === first.id) return { ...p, row: coord.row, col: coord.col };
          if (p.id === clicked.id)
            return { ...p, row: first.row, col: first.col };
          return p;
        }),
      }));
      setSetupSwapCoord(null);
      return;
    }

    if (game.phase !== 'PLAYING' || game.turn !== viewer || aiThinking) return;

    // Shroud selection mode
    if (shroudMode) {
      const clicked = getPieceAt(game.pieces, coord.row, coord.col);
      if (
        !clicked ||
        clicked.owner !== viewer ||
        clicked.type === 'crown' ||
        clicked.stunnedTurns > 0
      ) {
        return;
      }
      sound.playSelect();
      setShroudSelection((prev) => {
        if (prev.includes(clicked.id)) return prev.filter((id) => id !== clicked.id);
        if (prev.length >= 2) return [prev[1], clicked.id];
        return [...prev, clicked.id];
      });
      return;
    }

    // Check if clicking a legal move destination
    const chosenMove = legalMoves.find(
      (m) => m.to.row === coord.row && m.to.col === coord.col,
    );
    if (chosenMove) {
      const result = executeMove(game, chosenMove);
      applyMoveResult(result, false);
      return;
    }

    // Otherwise select/deselect clicked piece
    const clicked = getPieceAt(game.pieces, coord.row, coord.col);
    if (!clicked) {
      setSelectedCoord(null);
      return;
    }
    if (
      selectedCoord?.row === coord.row &&
      selectedCoord?.col === coord.col
    ) {
      setSelectedCoord(null);
      return;
    }
    sound.playSelect();
    setSelectedCoord(coord);
  };

  const handleToggleShroud = () => {
    sound.playSelect();
    setSelectedCoord(null);
    setShroudSelection([]);
    setShroudMode((prev) => !prev);
  };

  const handleExecuteShroud = (doSwap: boolean) => {
    if (shroudSelection.length !== 2) return;
    const res = executeShroud(
      game,
      shroudSelection[0],
      shroudSelection[1],
      doSwap,
    );
    sound.playShroud();
    spawnEffect('smoke', res.coords, 1150);
    setShroudMode(false);
    setShroudSelection([]);
    setSelectedCoord(null);

    if (res.state.mode === 'local') {
      setGame({
        ...res.state,
        phase: 'PASS_CURTAIN',
        nextPhaseAfterCurtain: 'PLAYING',
      });
    } else {
      setGame(res.state);
    }
  };

  const handlePassTurn = () => {
    const next = passTurnStunned(game);
    if (next.mode === 'local') {
      setGame({
        ...next,
        phase: 'PASS_CURTAIN',
        nextPhaseAfterCurtain: 'PLAYING',
      });
    } else {
      setGame(next);
    }
  };

  if (inTitle) {
    return (
      <>
        <TitleScreen
          mode={mode}
          difficulty={difficulty}
          stats={stats}
          muted={muted}
          onModeChange={setMode}
          onDifficultyChange={setDifficulty}
          onToggleMute={handleToggleMute}
          onStart={() => startNewMatch(mode, difficulty)}
          onOpenRules={() => setRulesOpen(true)}
        />
        <RulesDrawer open={rulesOpen} onClose={() => setRulesOpen(false)} />
      </>
    );
  }

  const banner = game.surpriseBanner;
  const activePreset =
    game.setupPlayer === 'white' ? whitePreset : blackPreset;
  const nextCurtainPlayer =
    game.nextPhaseAfterCurtain === 'SETUP' ? game.setupPlayer : game.turn;

  return (
    <div className="relative min-h-full w-full flex flex-col bg-[#121517] overflow-x-clip">
      {/* Subtle walnut table surface */}
      <div className="fixed inset-0 pointer-events-none">
        <img
          src="/src/assets/images/table_backdrop_walnut_1798412995387.jpg"
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-32"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0E1113]/85 via-[#121517]/75 to-[#0C0F11]/95" />
      </div>

      {/* Top Bar (3-zone contract) */}
      <header className="relative z-10 flex items-center justify-between gap-8 px-5 sm:px-8 py-4 border-b border-[#EFEAE0]/10">
        <button
          type="button"
          onClick={handleReturnHome}
          className="text-xl font-semibold tracking-wider text-[#F4EFE4] hover:text-[#D4A24C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Veil
        </button>

        <nav className="flex items-center gap-5 sm:gap-6 text-sm text-[#CFC7B8]">
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="inline-flex items-center gap-1.5 hover:text-[#F4EFE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Rules</span>
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            className="inline-flex items-center gap-1.5 hover:text-[#F4EFE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
            <span className="hidden sm:inline">
              {muted ? 'Muted' : 'Sound'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleReturnHome}
            className="inline-flex items-center gap-1.5 hover:text-[#F4EFE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </nav>

        <button
          type="button"
          onClick={() => startNewMatch(game.mode, game.difficulty)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold text-[#16191D] bg-[#D4A24C] hover:bg-[#E1B462] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          New Game
        </button>
      </header>

      {/* Main Arena */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-8 py-6">
        <div className="w-full max-w-[1040px] grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-6 lg:gap-8 items-start">
          {/* Center Board Column */}
          <div className="flex flex-col items-center">
            {/* Compact Surprise Banner slot (reserved height prevents layout shift) */}
            <div className="w-full max-w-[540px] min-h-[42px] mb-2.5 flex items-center justify-center">
              {banner ? (
                <div
                  key={banner.id}
                  className="anim-toast w-full px-4 py-2 rounded-md border flex items-center justify-center gap-2 text-xs text-center bg-[#181C20]/90 border-[#EFEAE0]/15"
                >
                  <span
                    className={`font-semibold shrink-0 ${
                      banner.tone === 'snare' || banner.tone === 'check'
                        ? 'text-[#E87A6B]'
                        : banner.tone === 'shroud'
                          ? 'text-[#7CC4C4]'
                          : 'text-[#E5B85D]'
                    }`}
                  >
                    {banner.title}
                  </span>
                  <span aria-hidden="true" className="text-[#6F6A60]">
                    ·
                  </span>
                  <span className="text-[#DDD6C8] truncate">
                    {banner.detail}
                  </span>
                </div>
              ) : game.phase === 'SETUP' ? (
                <p className="text-xs text-[#C2BAB0] text-center">
                  Tap two veiled stones to swap them, or tap rank{' '}
                  {game.setupPlayer === 'white' ? '3' : '4'} to move your Snare.
                </p>
              ) : null}
            </div>

            <BoardView
              state={game}
              viewer={viewer}
              flipped={flipped}
              selectedCoord={selectedCoord}
              legalMoves={legalMoves}
              shroudMode={shroudMode}
              shroudSelection={shroudSelection}
              setupSwapCoord={setupSwapCoord}
              effects={effects}
              recentlyRevealedId={recentlyRevealedId}
              interactive={
                game.phase === 'SETUP' ||
                (game.phase === 'PLAYING' &&
                  game.turn === viewer &&
                  !aiThinking)
              }
              onSquareClick={handleSquareClick}
            />
          </div>

          {/* Right Tactical Sidebar */}
          <GameSidebar
            state={game}
            viewer={viewer}
            selectedPiece={selectedPiece}
            activePreset={activePreset}
            shroudMode={shroudMode}
            shroudSelection={shroudSelection}
            hasNoLegalMoves={hasNoLegalMoves}
            aiThinking={aiThinking}
            onSelectPreset={handleSelectPreset}
            onConfirmSetup={handleConfirmSetup}
            onToggleShroud={handleToggleShroud}
            onExecuteShroud={handleExecuteShroud}
            onPassTurn={handlePassTurn}
          />
        </div>
      </main>

      {/* Pass & Play privacy curtain */}
      {game.phase === 'PASS_CURTAIN' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-[#0E1114]/96 backdrop-blur-md">
          <div className="max-w-sm w-full text-center flex flex-col items-center">
            <p className="text-xs text-[#D4A24C] tracking-[0.12em] font-medium mb-2">
              Pass the screen
            </p>
            <h2
              className="text-3xl font-semibold text-[#F6F1E6]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {nextCurtainPlayer === 'white' ? 'White' : 'Black'}&apos;s turn
            </h2>
            <p className="mt-3 text-sm text-[#B8B0A0] leading-relaxed">
              {game.nextPhaseAfterCurtain === 'SETUP'
                ? 'Hidden pieces are shielded. Arrange your secret formation when ready.'
                : 'Hand the screen over before revealing your hidden pieces.'}
            </p>
            {game.surpriseBanner && game.nextPhaseAfterCurtain === 'PLAYING' && (
              <p className="mt-4 text-xs text-[#D9D1C3] border-t border-b border-[#EFEAE0]/10 py-2.5 px-3 w-full">
                Last turn: {game.surpriseBanner.title} —{' '}
                {game.surpriseBanner.detail}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                sound.playSelect();
                setGame((curr) => ({
                  ...curr,
                  phase: curr.nextPhaseAfterCurtain,
                }));
              }}
              className="mt-7 px-8 py-3 rounded-md bg-[#D4A24C] hover:bg-[#E1B462] text-[#15181B] text-sm font-semibold transition-colors cursor-pointer"
            >
              I&apos;m Ready
            </button>
          </div>
        </div>
      )}

      {/* Victory / Defeat modal */}
      {game.phase === 'GAME_OVER' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-6 bg-black/70 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-[#181C20] border border-[#C6A25E]/40 p-7 text-center shadow-2xl">
            <p className="text-xs text-[#D4A24C] tracking-[0.12em] font-medium">
              Match complete
            </p>
            <h2
              className="mt-2 text-3xl font-semibold text-[#F6F1E6]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {game.isDraw
                ? 'Draw'
                : game.mode === 'ai'
                ? game.winner === 'white'
                  ? 'Victory'
                  : 'Defeat'
                : `${game.winner === 'white' ? 'White' : 'Black'} wins`}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#CFC8BA]">
              {game.winReason}
            </p>

            <div className="mt-6 py-3.5 border-y border-[#EFEAE0]/10 grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div>
                <p className="font-mono text-base text-[#F4EFE4]">
                  {game.turnNumber}
                </p>
                <p className="text-[#9E978A] mt-0.5">Turns</p>
              </div>
              <div>
                <p className="font-mono text-base text-[#E5B85D]">
                  {game.history.filter((h) => Boolean(h.revealedType)).length}
                </p>
                <p className="text-[#9E978A] mt-0.5">Reveals</p>
              </div>
              <div>
                <p className="font-mono text-base text-[#E06D5E]">
                  {game.history.filter((h) => h.snareTriggered).length}
                </p>
                <p className="text-[#9E978A] mt-0.5">Snares</p>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => startNewMatch(game.mode, game.difficulty)}
                className="px-6 py-2.5 rounded-md bg-[#D4A24C] hover:bg-[#E1B462] text-[#15181B] text-sm font-semibold transition-colors cursor-pointer"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={handleReturnHome}
                className="px-5 py-2.5 rounded-md bg-[#252A2F] hover:bg-[#30363C] text-[#E6DFD1] text-sm font-medium transition-colors cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      <RulesDrawer open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
