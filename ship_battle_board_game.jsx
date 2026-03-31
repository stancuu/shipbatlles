import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Ship, Crosshair, Waves, Trophy, Users, Copy, LogIn } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const BOARD_SIZE = 8;
const SHIPS = [4, 3, 3, 2, 2];

// Add your own Supabase project credentials here.
// You need a project with Realtime enabled.
const SUPABASE_URL = 'https://mnipevltspisrwvpnxhk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1uaXBldmx0c3Bpc3J3dnBueGhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ5MjQzMDYsImV4cCI6MjA5MDUwMDMwNn0._KfyujZnjwg5QLoYk1AOyoCmiCXe3LjINAnAbLdya9s';

const hasSupabaseConfig = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

const supabase = hasSupabaseConfig ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

function createEmptyBoard() {
  return Array.from({ length: BOARD_SIZE }, () =>
    Array.from({ length: BOARD_SIZE }, () => ({
      ship: null,
      hit: false,
      miss: false,
    }))
  );
}

function inBounds(r, c) {
  return r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE;
}

function canPlaceShip(board, row, col, length, horizontal) {
  for (let i = 0; i < length; i++) {
    const r = horizontal ? row : row + i;
    const c = horizontal ? col + i : col;
    if (!inBounds(r, c) || board[r][c].ship !== null) return false;
  }
  return true;
}

function placeShip(board, row, col, length, horizontal, shipId) {
  const newBoard = board.map((r) => r.map((cell) => ({ ...cell })));
  const cells = [];
  for (let i = 0; i < length; i++) {
    const r = horizontal ? row : row + i;
    const c = horizontal ? col + i : col;
    newBoard[r][c].ship = shipId;
    cells.push([r, c]);
  }
  return { board: newBoard, cells };
}

function randomizeFleet() {
  let board = createEmptyBoard();
  const ships = [];

  SHIPS.forEach((length, index) => {
    let placed = false;
    while (!placed) {
      const horizontal = Math.random() > 0.5;
      const row = Math.floor(Math.random() * BOARD_SIZE);
      const col = Math.floor(Math.random() * BOARD_SIZE);
      if (canPlaceShip(board, row, col, length, horizontal)) {
        const result = placeShip(board, row, col, length, horizontal, index);
        board = result.board;
        ships.push({ id: index, length, cells: result.cells, sunk: false });
        placed = true;
      }
    }
  });

  return { board, ships };
}

function updateSunkShips(board, ships) {
  return ships.map((ship) => ({
    ...ship,
    sunk: ship.cells.every(([r, c]) => board[r][c].hit),
  }));
}

function allShipsSunk(board, ships) {
  return ships.every((ship) => ship.cells.every(([r, c]) => board[r][c].hit));
}

function serializeBoard(board) {
  return JSON.stringify(board);
}

function deserializeBoard(value) {
  try {
    return JSON.parse(value);
  } catch {
    return createEmptyBoard();
  }
}

function generateRoomCode() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function getDevicePlayerId() {
  const existing = localStorage.getItem('ship-battle-player-id');
  if (existing) return existing;
  const created = `player_${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem('ship-battle-player-id', created);
  return created;
}

function getDeviceName() {
  const existing = localStorage.getItem('ship-battle-player-name');
  if (existing) return existing;
  const created = `Captain ${Math.floor(Math.random() * 900 + 100)}`;
  localStorage.setItem('ship-battle-player-name', created);
  return created;
}

function maskEnemyBoard(board) {
  return board.map((row) =>
    row.map((cell) => ({
      ship: null,
      hit: cell.hit,
      miss: cell.miss,
    }))
  );
}

function Board({ board, onCellClick, revealShips = false, disabled = false, title }) {
  return (
    <Card className="rounded-2xl shadow-lg border-0">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-4">
          <Waves className="w-5 h-5" />
          <h2 className="text-lg font-semibold">{title}</h2>
        </div>
        <div className="grid grid-cols-8 gap-1 bg-slate-100 p-2 rounded-2xl">
          {board.flatMap((row, r) =>
            row.map((cell, c) => {
              const hasShip = cell.ship !== null;
              const isHit = cell.hit;
              const isMiss = cell.miss;
              const showShip = revealShips && hasShip;

              let content = '';
              let extra = 'bg-sky-100 hover:bg-sky-200';
              if (showShip && !isHit) extra = 'bg-slate-700 text-white';
              if (isHit) {
                extra = 'bg-red-500 text-white';
                content = '✕';
              }
              if (isMiss) {
                extra = 'bg-slate-300 text-slate-700';
                content = '•';
              }

              return (
                <button
                  key={`${r}-${c}`}
                  onClick={() => !disabled && onCellClick?.(r, c)}
                  disabled={disabled || isHit || isMiss}
                  className={`aspect-square rounded-xl text-lg font-bold transition ${extra} disabled:cursor-not-allowed`}
                >
                  {content}
                </button>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function ShipBattleBoardGame() {
  const devicePlayerId = useMemo(() => getDevicePlayerId(), []);
  const [playerName, setPlayerName] = useState(getDeviceName());
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [channel, setChannel] = useState(null);
  const [connected, setConnected] = useState(false);

  const [myBoard, setMyBoard] = useState(createEmptyBoard());
  const [myShips, setMyShips] = useState([]);
  const [enemyBoard, setEnemyBoard] = useState(createEmptyBoard());
  const [enemyShips, setEnemyShips] = useState([]);
  const [myRole, setMyRole] = useState('');
  const [opponentName, setOpponentName] = useState('Waiting for opponent');
  const [turn, setTurn] = useState('player1');
  const [message, setMessage] = useState('Create a room or join one to start.');
  const [gameOver, setGameOver] = useState(false);
  const [playersReady, setPlayersReady] = useState({ player1: false, player2: false });

  useEffect(() => {
    localStorage.setItem('ship-battle-player-name', playerName);
  }, [playerName]);

  useEffect(() => {
    return () => {
      if (channel) supabase?.removeChannel(channel);
    };
  }, [channel]);

  const makeFreshFleet = () => {
    const fleet = randomizeFleet();
    setMyBoard(fleet.board);
    setMyShips(fleet.ships);
    return fleet;
  };

  const resetLocalState = () => {
    setEnemyBoard(createEmptyBoard());
    setEnemyShips([]);
    setTurn('player1');
    setMessage('Waiting for both players to be ready.');
    setGameOver(false);
    setPlayersReady({ player1: false, player2: false });
    makeFreshFleet();
  };

  const broadcast = async (type, payload) => {
    if (!channel) return;
    await channel.send({ type: 'broadcast', event: type, payload });
  };

  const sendPresenceState = async (nextRole, nextBoard, nextShips) => {
    if (!channel) return;
    await channel.track({
      playerId: devicePlayerId,
      playerName,
      role: nextRole,
      ready: true,
      board: serializeBoard(nextBoard),
      ships: JSON.stringify(nextShips),
      onlineAt: new Date().toISOString(),
    });
  };

  const syncFromPresence = (presenceState) => {
    const all = Object.values(presenceState || {}).flat();
    const p1 = all.find((p) => p.role === 'player1');
    const p2 = all.find((p) => p.role === 'player2');

    setPlayersReady({
      player1: Boolean(p1?.ready),
      player2: Boolean(p2?.ready),
    });

    if (myRole === 'player1' && p2) {
      setOpponentName(p2.playerName || 'Player 2');
      setEnemyBoard(maskEnemyBoard(deserializeBoard(p2.board)));
      setEnemyShips(JSON.parse(p2.ships || '[]'));
    }

    if (myRole === 'player2' && p1) {
      setOpponentName(p1.playerName || 'Player 1');
      setEnemyBoard(maskEnemyBoard(deserializeBoard(p1.board)));
      setEnemyShips(JSON.parse(p1.ships || '[]'));
    }

    if (p1 && p2 && !gameOver) {
      setMessage((prev) => prev.includes('wins') ? prev : `${turn === myRole ? 'Your turn.' : `${opponentName}'s turn.`}`);
    }
  };

  const attachChannel = async (code, preferredRole) => {
    if (!supabase) return;

    if (channel) {
      await supabase.removeChannel(channel);
    }

    const nextChannel = supabase.channel(`ship-battle-${code}`, {
      config: {
        presence: { key: devicePlayerId },
        broadcast: { self: true },
      },
    });

    nextChannel
      .on('presence', { event: 'sync' }, () => {
        const state = nextChannel.presenceState();
        const people = Object.values(state).flat();

        const existingP1 = people.find((p) => p.role === 'player1');
        const existingP2 = people.find((p) => p.role === 'player2');

        let assignedRole = preferredRole;
        if (!assignedRole) {
          if (!existingP1 || existingP1.playerId === devicePlayerId) assignedRole = 'player1';
          else if (!existingP2 || existingP2.playerId === devicePlayerId) assignedRole = 'player2';
          else assignedRole = 'spectator';
        }

        if (assignedRole !== myRole) setMyRole(assignedRole);
        syncFromPresence(state);
      })
      .on('broadcast', { event: 'attack' }, ({ payload }) => {
        if (payload.targetRole !== myRole || gameOver) return;

        const boardCopy = myBoard.map((row) => row.map((cell) => ({ ...cell })));
        const { row, col, attackerRole } = payload;
        if (boardCopy[row][col].hit || boardCopy[row][col].miss) return;

        let result = 'miss';
        let winner = null;
        if (boardCopy[row][col].ship !== null) {
          boardCopy[row][col].hit = true;
          result = 'hit';
        } else {
          boardCopy[row][col].miss = true;
        }

        const refreshedShips = updateSunkShips(boardCopy, myShips);
        const fleetDestroyed = allShipsSunk(boardCopy, refreshedShips);
        if (fleetDestroyed) {
          winner = attackerRole;
          setGameOver(true);
          setMessage('You lost. Your fleet has been destroyed.');
        } else {
          setMessage(result === 'hit' ? 'Your fleet was hit.' : 'Opponent missed.');
        }

        setMyBoard(boardCopy);
        setMyShips(refreshedShips);
        setTurn(fleetDestroyed ? attackerRole : myRole);

        nextChannel.send({
          type: 'broadcast',
          event: 'attack-result',
          payload: {
            attackerRole,
            defenderRole: myRole,
            row,
            col,
            result,
            winner,
            defenderShips: refreshedShips,
          },
        });

        nextChannel.track({
          playerId: devicePlayerId,
          playerName,
          role: myRole,
          ready: true,
          board: serializeBoard(boardCopy),
          ships: JSON.stringify(refreshedShips),
          onlineAt: new Date().toISOString(),
        });
      })
      .on('broadcast', { event: 'attack-result' }, ({ payload }) => {
        if (payload.attackerRole !== myRole) return;

        const boardCopy = enemyBoard.map((row) => row.map((cell) => ({ ...cell })));
        if (payload.result === 'hit') boardCopy[payload.row][payload.col].hit = true;
        else boardCopy[payload.row][payload.col].miss = true;

        setEnemyBoard(boardCopy);
        setEnemyShips(payload.defenderShips || []);

        if (payload.winner) {
          setGameOver(true);
          setTurn(payload.winner);
          setMessage('You win. Enemy fleet destroyed.');
        } else {
          const nextTurn = payload.result === 'hit' ? myRole : payload.defenderRole;
          setTurn(nextTurn);
          setMessage(payload.result === 'hit' ? 'Hit confirmed. Play again.' : `${opponentName}'s turn.`);
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setConnected(true);
          setRoomCode(code);
          setChannel(nextChannel);
          const fleet = randomizeFleet();
          setMyBoard(fleet.board);
          setMyShips(fleet.ships);
          setEnemyBoard(createEmptyBoard());
          setEnemyShips([]);
          const resolvedRole = preferredRole || 'player1';
          setMyRole(resolvedRole);
          setMessage('Connected. Waiting for both players to be ready.');
          await nextChannel.track({
            playerId: devicePlayerId,
            playerName,
            role: resolvedRole,
            ready: true,
            board: serializeBoard(fleet.board),
            ships: JSON.stringify(fleet.ships),
            onlineAt: new Date().toISOString(),
          });
        }
      });
  };

  const createRoom = async () => {
    if (!supabase) return;
    const code = generateRoomCode();
    await attachChannel(code, 'player1');
  };

  const joinRoom = async () => {
    if (!supabase || !roomCodeInput.trim()) return;
    await attachChannel(roomCodeInput.trim().toUpperCase(), 'player2');
  };

  const reshuffleFleet = async () => {
    const fleet = makeFreshFleet();
    setGameOver(false);
    setMessage('Fleet randomized. Waiting for sync.');
    await sendPresenceState(myRole, fleet.board, fleet.ships);
  };

  const resetMatch = async () => {
    resetLocalState();
    const fleet = randomizeFleet();
    setMyBoard(fleet.board);
    setMyShips(fleet.ships);
    await broadcast('reset-match', { by: myRole });
    await sendPresenceState(myRole, fleet.board, fleet.ships);
    setMessage('Match reset. Waiting for both boards.');
  };

  useEffect(() => {
    if (!channel) return;

    const unsubscribe = channel.on('broadcast', { event: 'reset-match' }, async () => {
      const fleet = randomizeFleet();
      setMyBoard(fleet.board);
      setMyShips(fleet.ships);
      setEnemyBoard(createEmptyBoard());
      setEnemyShips([]);
      setGameOver(false);
      setTurn('player1');
      setMessage('Match reset. Waiting for both boards.');
      await sendPresenceState(myRole, fleet.board, fleet.ships);
    });

    return () => {
      unsubscribe?.unsubscribe?.();
    };
  }, [channel, myRole]);

  const bothReady = playersReady.player1 && playersReady.player2;
  const isMyTurn = bothReady && turn === myRole && !gameOver;

  const fireAtEnemy = async (r, c) => {
    if (!isMyTurn || !channel) return;
    const cell = enemyBoard[r][c];
    if (cell.hit || cell.miss) return;

    await broadcast('attack', {
      attackerRole: myRole,
      targetRole: myRole === 'player1' ? 'player2' : 'player1',
      row: r,
      col: c,
    });

    setMessage('Attack sent...');
  };

  const mySunk = myShips.filter((s) => s.sunk).length;
  const enemySunk = enemyShips.filter((s) => s.sunk).length;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-sky-50 p-6">
      <div className="max-w-6xl mx-auto">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h1 className="text-4xl font-bold tracking-tight flex items-center gap-3">
                <Ship className="w-9 h-9" />
                Ship Battle Online
              </h1>
              <p className="text-slate-600 mt-2">Two-player online Battleship with room codes for two different computers.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={reshuffleFleet} variant="outline" className="rounded-2xl">
                <RotateCcw className="w-4 h-4 mr-2" />
                Randomize Fleet
              </Button>
              <Button onClick={resetMatch} className="rounded-2xl px-5">
                <RotateCcw className="w-4 h-4 mr-2" />
                Reset Match
              </Button>
            </div>
          </div>
        </motion.div>

        {!hasSupabaseConfig && (
          <Card className="rounded-2xl shadow-md border-0 mb-6">
            <CardContent className="p-5">
              <div className="font-semibold mb-2">Setup needed</div>
              <p className="text-sm text-slate-700 leading-relaxed">
                To play from 2 different computers, add your Supabase URL and anon key at the top of this file.
                Then both players can open the app, create or join the same room code, and play in real time.
              </p>
            </CardContent>
          </Card>
        )}

        <div className="grid lg:grid-cols-4 gap-4 mb-6">
          <Card className="rounded-2xl shadow-md border-0 lg:col-span-2">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center gap-2 text-slate-700">
                <Users className="w-5 h-5" />
                <span className="font-semibold">Room</span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Input value={playerName} onChange={(e) => setPlayerName(e.target.value)} placeholder="Your captain name" className="rounded-xl" />
                <Button onClick={createRoom} disabled={!hasSupabaseConfig} className="rounded-xl">
                  Create Room
                </Button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Input value={roomCodeInput} onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())} placeholder="Enter room code" className="rounded-xl" />
                <Button onClick={joinRoom} disabled={!hasSupabaseConfig} variant="outline" className="rounded-xl">
                  <LogIn className="w-4 h-4 mr-2" />
                  Join Room
                </Button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-slate-100 p-3">
                  <div className="text-slate-500">Your role</div>
                  <div className="font-semibold capitalize">{myRole || 'Not connected'}</div>
                </div>
                <div className="rounded-xl bg-slate-100 p-3">
                  <div className="text-slate-500">Room code</div>
                  <div className="font-semibold flex items-center gap-2">
                    {roomCode || '—'}
                    {roomCode && (
                      <button onClick={() => navigator.clipboard.writeText(roomCode)} className="inline-flex">
                        <Copy className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-md border-0">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-700 mb-2">
                <Crosshair className="w-5 h-5" />
                <span className="font-semibold">Turn</span>
              </div>
              <p className="text-2xl font-bold capitalize">{gameOver ? 'Finished' : turn || '—'}</p>
              <p className="text-sm text-slate-500 mt-2">{isMyTurn ? 'You can attack now.' : 'Waiting.'}</p>
            </CardContent>
          </Card>

          <Card className="rounded-2xl shadow-md border-0">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-slate-700 mb-2">
                <Trophy className="w-5 h-5" />
                <span className="font-semibold">Ships sunk</span>
              </div>
              <p className="text-lg">You: <span className="font-bold">{enemySunk}</span> / {SHIPS.length}</p>
              <p className="text-lg">Opponent: <span className="font-bold">{mySunk}</span> / {SHIPS.length}</p>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-2xl shadow-md border-0 mb-6">
          <CardContent className="p-5">
            <div className="text-slate-700 mb-2 font-semibold">Status</div>
            <p className="text-sm md:text-base leading-relaxed">{message}</p>
            <div className="mt-3 text-sm text-slate-500">
              Connection: {connected ? 'connected' : 'not connected'} · Opponent: {opponentName} · Ready: {bothReady ? 'both players ready' : 'waiting for second player'}
            </div>
          </CardContent>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6">
          <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}>
            <Board board={myBoard} revealShips={true} disabled={true} title="Your Fleet" />
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <Board
              board={enemyBoard}
              onCellClick={fireAtEnemy}
              revealShips={gameOver}
              disabled={!isMyTurn}
              title="Enemy Waters"
            />
          </motion.div>
        </div>

        <div className="mt-6 text-sm text-slate-600 space-y-1">
          <p>How to play: Player 1 creates a room and shares the code. Player 2 joins from another computer.</p>
          <p>Each device keeps its own real fleet hidden. The enemy board only shows hits and misses.</p>
        </div>
      </div>
    </div>
  );
}
