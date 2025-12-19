import { parentPort, workerData } from 'node:worker_threads';
import { parseTicks, parseHeader } from '@laihoe/demoparser2';
import { MAP_DATA } from '../utils/maps';
import fs from 'node:fs';

const KEY = {
  NAME: 'n',
  TEAM: 't',
  HEALTH: 'h',
  X: 'x',
  Y: 'y',
  Z_LEVEL: 'l',
  SHOTS_FIRED: 'sf',
  YAW: 'yw',
} as const;

const TICK_INTERVAL = 8;
const { filePath } = workerData;

try {
  const buffer = fs.readFileSync(filePath);
  const header = parseHeader(buffer);
  const mapConfig = MAP_DATA[header.map_name || 'unknown'];

  // Basic reliable fields
  const fields = ['tick', 'X', 'Y', 'Z', 'player_name', 'team_num', 'health', 'shots_fired', 'yaw'];
  const rawTicks = parseTicks(buffer, fields, []) as any[];

  const snapshots: any[] = [];
  const worldState: Record<string, any> = {};
  let lastSavedTick = -1;

  for (let i = 0; i < rawTicks.length; i++) {
    const row = rawTicks[i];

    // Filter out spectators/invalid players
    if (row.player_name && [2, 3].includes(row.team_num)) {
      updatePlayerInState(row, worldState, mapConfig);
    }

    if (row.tick >= lastSavedTick + TICK_INTERVAL) {
      // Filter: only include living players in the snapshot
      const activePlayers = Object.values(worldState)
        .filter((p) => p[KEY.HEALTH] > 0)
        .map((p) => ({ ...p }));

      snapshots.push({
        t: row.tick,
        p: activePlayers,
      });
      lastSavedTick = row.tick;
    }
  }

  parentPort?.postMessage({
    success: true,
    data: { map: header.map_name, legend: KEY, snapshots, tickRate: TICK_INTERVAL },
  });
} catch (err: any) {
  parentPort?.postMessage({ success: false, error: err.message });
}

function updatePlayerInState(row: any, state: any, mapConfig: any) {
  let x = row.X,
    y = row.Y,
    l = 0;

  if (mapConfig) {
    // Convert game coordinates to 0-100 percentage values
    const canvasX = (row.X - mapConfig.pos_x) / mapConfig.scale;
    const canvasY = (mapConfig.pos_y - row.Y) / mapConfig.scale;
    x = Number(((canvasX / 1024) * 100).toFixed(2));
    y = Number(((canvasY / 1024) * 100).toFixed(2));
    if (mapConfig.split_z !== undefined && row.Z > mapConfig.split_z) l = 1;
  }

  state[row.player_name] = {
    [KEY.NAME]: row.player_name,
    [KEY.TEAM]: row.team_num,
    [KEY.HEALTH]: row.health,
    [KEY.X]: x,
    [KEY.Y]: y,
    [KEY.Z_LEVEL]: l,
    [KEY.SHOTS_FIRED]: row.shots_fired,
    [KEY.YAW]: row.yaw,
  };
}
