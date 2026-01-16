import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
app.use(cors());

const {
  RPC_URL,
  RPC_URLS,
  DAPP_ADDRESS,
  VITE_DAPP_ADDRESS,
  CORE_ADDRESS,
  VITE_CORE_ADDRESS,
  READER_ADDRESS,
  VITE_READER_ADDRESS,
  DAPP_DEPLOY_BLOCK,
  VITE_DAPP_DEPLOY_BLOCK,
  NONWORKING_START_BLOCK,
  NONWORKING_POLL_MS,
  LAPSE_START_BLOCK,
  LAPSE_POLL_MS,
} = process.env;
const RESOLVED_DAPP_ADDRESS = CORE_ADDRESS || VITE_CORE_ADDRESS || DAPP_ADDRESS || VITE_DAPP_ADDRESS;
const RESOLVED_READER_ADDRESS = READER_ADDRESS || VITE_READER_ADDRESS;
const DECIMALS = 18;

const parseRpcUrls = () => {
  const raw = RPC_URLS || RPC_URL || '';
  return String(raw)
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
};

const RPC_URL_LIST = parseRpcUrls();

if (!RPC_URL_LIST.length || !RESOLVED_DAPP_ADDRESS) {
  throw new Error('Missing RPC_URL(S) or DAPP_ADDRESS in .env');
}

const DAPP_ABI = [
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    name: 'users',
    outputs: [
      { internalType: 'uint256', name: 'totalDeposits', type: 'uint256' },
      { internalType: 'uint256', name: 'workingIncome', type: 'uint256' },
      { internalType: 'uint256', name: 'queueIncome', type: 'uint256' },
      { internalType: 'uint256', name: 'totalIncome', type: 'uint256' }
    ],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    name: 'pendingWithdraw',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    name: 'sponsorOf',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    name: 'isRegistered',
    outputs: [{ internalType: 'bool', name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [],
    name: 'queueCount',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'getUserDirectCount',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'getUserDirectReferrals',
    outputs: [{ internalType: 'address[]', name: '', type: 'address[]' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'getUserTeamLevelCounts',
    outputs: [{ internalType: 'uint32[20]', name: '', type: 'uint32[20]' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'getUserTeamLevelCountsPublic',
    outputs: [{ internalType: 'uint32[20]', name: '', type: 'uint32[20]' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address[]', name: 'addrs', type: 'address[]' }],
    name: 'getUsersBasic',
    outputs: [
      {
        components: [
          { internalType: 'address', name: 'user', type: 'address' },
          { internalType: 'uint32', name: 'id', type: 'uint32' },
          { internalType: 'address', name: 'sponsor', type: 'address' },
          { internalType: 'bool', name: 'registered', type: 'bool' },
          { internalType: 'bool', name: 'disabled', type: 'bool' },
          { internalType: 'bool', name: 'capless', type: 'bool' },
          { internalType: 'uint256', name: 'totalDeposits', type: 'uint256' },
          { internalType: 'uint256', name: 'totalIncome', type: 'uint256' },
          { internalType: 'uint256', name: 'workingIncome', type: 'uint256' },
          { internalType: 'uint256', name: 'queueIncome', type: 'uint256' },
          { internalType: 'uint256', name: 'lastDepositAmount', type: 'uint256' },
          { internalType: 'uint256', name: 'directCount', type: 'uint256' },
          { internalType: 'uint256', name: 'pending', type: 'uint256' }
        ],
        internalType: 'struct Layer2QueueIncomeDappCore.UserBasicView[]',
        name: 'out',
        type: 'tuple[]'
      }
    ],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [],
    name: 'owner',
    outputs: [{ internalType: 'address', name: '', type: 'address' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [
      { internalType: 'address', name: 'sponsor', type: 'address' },
      { internalType: 'uint256', name: 'amount', type: 'uint256' }
    ],
    name: 'registerAndDeposit',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'uint256', name: 'amount', type: 'uint256' }],
    name: 'reDeposit',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function'
  },
  {
    inputs: [],
    name: 'withdrawPending',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function'
  },
  {
    inputs: [
      { internalType: 'address[]', name: 'wallets', type: 'address[]' },
      { internalType: 'uint16[]', name: 'bps', type: 'uint16[]' }
    ],
    name: 'setAdminWallets',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: '_company', type: 'address' }],
    name: 'setCompany',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'bool', name: '_paused', type: 'bool' }],
    name: 'setPaused',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function'
  }
];

const resolveProvider = async () => {
  for (const url of RPC_URL_LIST) {
    try {
      const p = new ethers.providers.JsonRpcProvider(url);
      await p.getNetwork();
      return p;
    } catch {
      // try next RPC
    }
  }
  throw new Error('Unable to connect to any RPC_URL(S)');
};

const provider = await resolveProvider();
const dapp = new ethers.Contract(RESOLVED_DAPP_ADDRESS, DAPP_ABI, provider);
const READER_ABI = [
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'getUserDirectCount',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function'
  },
  {
    inputs: [{ internalType: 'address', name: 'user', type: 'address' }],
    name: 'getUserTeamLevelCounts',
    outputs: [{ internalType: 'uint32[20]', name: '', type: 'uint32[20]' }],
    stateMutability: 'view',
    type: 'function'
  }
];
const reader = RESOLVED_READER_ADDRESS
  ? new ethers.Contract(RESOLVED_READER_ADDRESS, READER_ABI, provider)
  : null;

const NONWORKING_EVENT_ABI = {
  anonymous: false,
  inputs: [
    { indexed: true, internalType: 'address', name: 'missedUser', type: 'address' },
    { indexed: true, internalType: 'address', name: 'fromUser', type: 'address' },
    { indexed: false, internalType: 'uint256', name: 'chunkLeftAtMiss', type: 'uint256' },
    { indexed: false, internalType: 'uint256', name: 'packedMeta', type: 'uint256' },
  ],
  name: 'NonWorkingMissedPacked',
  type: 'event',
};

const NONWORKING_STORE_PATH = path.join(__dirname, 'nonworking-missed.json');
const NONWORKING_CHUNK_SIZE = Number(process.env.NONWORKING_CHUNK_SIZE || 500);
const NONWORKING_POLL_INTERVAL = Number(NONWORKING_POLL_MS || 30000);

const nonworkingIface = new ethers.utils.Interface([NONWORKING_EVENT_ABI]);
const nonworkingTopic = nonworkingIface.getEventTopic('NonWorkingMissedPacked');

const DEFAULT_LOOKBACK_BLOCKS = Number(process.env.DEFAULT_LOOKBACK_BLOCKS || 200000);
const startBlockFallback = (latestBlock) => {
  const raw = NONWORKING_START_BLOCK || DAPP_DEPLOY_BLOCK || VITE_DAPP_DEPLOY_BLOCK;
  if (!raw) {
    if (Number.isFinite(latestBlock)) {
      return Math.max(0, Number(latestBlock) - DEFAULT_LOOKBACK_BLOCKS);
    }
    return 0;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

const loadNonworkingStore = () => {
  if (!fs.existsSync(NONWORKING_STORE_PATH)) {
    return { lastIndexedBlock: null, events: [] };
  }
  try {
    const raw = fs.readFileSync(NONWORKING_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      lastIndexedBlock: Number.isFinite(Number(parsed?.lastIndexedBlock)) ? Number(parsed.lastIndexedBlock) : null,
      events: Array.isArray(parsed?.events) ? parsed.events : [],
    };
  } catch (err) {
    console.error('Failed to load nonworking store', err);
    return { lastIndexedBlock: null, events: [] };
  }
};

let nonworkingStore = loadNonworkingStore();
const nonworkingSeen = new Set(
  (nonworkingStore.events || []).map((evt) => `${evt.txHash}-${evt.logIndex}`)
);

const persistNonworkingStore = () => {
  try {
    fs.writeFileSync(NONWORKING_STORE_PATH, JSON.stringify(nonworkingStore, null, 2));
  } catch (err) {
    console.error('Failed to persist nonworking store', err);
  }
};

const blockTimestampCache = new Map();
const getBlockTimestamp = async (blockNumber) => {
  if (blockTimestampCache.has(blockNumber)) return blockTimestampCache.get(blockNumber);
  const block = await provider.getBlock(blockNumber);
  const ts = block?.timestamp ? Number(block.timestamp) : 0;
  blockTimestampCache.set(blockNumber, ts);
  return ts;
};

const decodePackedMeta = (packedMeta) => {
  const packed = BigInt(packedMeta?.toString?.() || '0');
  return {
    packedMeta: packed.toString(),
    queueId: Number(packed & 0xffffffffn),
    positionIndex: Number((packed >> 32n) & 0xffffn),
    chunkNo: Number((packed >> 48n) & 0xffn),
    missReason: Number((packed >> 56n) & 0xffn),
  };
};

let nonworkingIndexing = false;
const indexNonworkingMissed = async () => {
  if (nonworkingIndexing) return;
  nonworkingIndexing = true;
  try {
    const latestBlock = await provider.getBlockNumber();
    const startBlock = nonworkingStore.lastIndexedBlock !== null
      ? nonworkingStore.lastIndexedBlock + 1
      : startBlockFallback(latestBlock);
    if (startBlock > latestBlock) return;
    let fromBlock = startBlock;
    while (fromBlock <= latestBlock) {
      const toBlock = Math.min(fromBlock + NONWORKING_CHUNK_SIZE - 1, latestBlock);
      const logs = await getLogsWithRetry({
        address: RESOLVED_DAPP_ADDRESS,
        fromBlock,
        toBlock,
        topics: [nonworkingTopic],
      }, 'NonWorkingMissedPacked');
      if (!logs) return;
      if (logs.pruned) {
        const fallbackStart = Math.max(0, Number(latestBlock) - DEFAULT_LOOKBACK_BLOCKS);
        nonworkingStore.lastIndexedBlock = fallbackStart;
        persistNonworkingStore();
        return;
      }
      for (const log of logs) {
        const key = `${log.transactionHash}-${log.logIndex}`;
        if (nonworkingSeen.has(key)) continue;
        let parsed;
        try {
          parsed = nonworkingIface.parseLog(log);
        } catch {
          continue;
        }
        const args = parsed?.args || {};
        const missedUser = args.missedUser?.toString?.() || '';
        const fromUser = args.fromUser?.toString?.() || '';
        const chunkLeftAtMiss = args.chunkLeftAtMiss ?? 0;
        const packedMeta = args.packedMeta ?? 0;
        const decoded = decodePackedMeta(packedMeta);
        const timestamp = log.blockNumber ? await getBlockTimestamp(log.blockNumber) : 0;

        nonworkingStore.events.push({
          blockNumber: log.blockNumber,
          txHash: log.transactionHash,
          logIndex: Number(log.logIndex ?? 0),
          timestamp,
          missedUser,
          fromUser,
          chunkLeftAtMiss: chunkLeftAtMiss?.toString?.() || '0',
          packedMeta: decoded.packedMeta,
          queueId: decoded.queueId,
          positionIndex: decoded.positionIndex,
          chunkNo: decoded.chunkNo,
          missReason: decoded.missReason,
        });
        nonworkingSeen.add(key);
      }
      nonworkingStore.lastIndexedBlock = toBlock;
      if (logs.length) {
        persistNonworkingStore();
      }
      fromBlock = toBlock + 1;
    }
  } catch (err) {
    console.error('NonWorkingMissedPacked indexer error', err);
  } finally {
    nonworkingIndexing = false;
  }
};

setInterval(() => {
  indexNonworkingMissed();
}, NONWORKING_POLL_INTERVAL);
indexNonworkingMissed();

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const WORKING_LEVELS = 20;
const LEVEL_BPS = [
  2000n, 1000n, 500n, 500n, 500n, 500n, 300n, 300n, 200n, 200n,
  100n, 100n, 100n, 100n, 100n, 100n, 100n, 100n, 100n, 100n,
];
const BPS_DENOM = 10000n;
const NONWORK_TOTAL_BPS = 2500n;
const HISTORY_LIMIT = Number(process.env.INCOME_HISTORY_LIMIT || 200);
const HISTORY_UNLIMITED = !Number.isFinite(HISTORY_LIMIT) || HISTORY_LIMIT <= 0;
const ADMIN_TX_LOOKBACK_BLOCKS = Number(process.env.ADMIN_TX_LOOKBACK_BLOCKS || DEFAULT_LOOKBACK_BLOCKS);
const DIRECT_DEPOSIT_TTL_MS = Number(process.env.DIRECT_DEPOSIT_TTL_MS || 60000);
const DIRECT_DEPOSIT_BATCH_SIZE = Number(process.env.DIRECT_DEPOSIT_BATCH_SIZE || 50);
const SKIP_TEAM_LOG_SCAN = String(process.env.SKIP_TEAM_LOG_SCAN || 'false').toLowerCase() === 'true';

const LAPSE_EVENTS = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'user', type: 'address' },
      { indexed: true, internalType: 'address', name: 'sponsor', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' },
    ],
    name: 'DepositMade',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'fromUser', type: 'address' },
      { indexed: true, internalType: 'address', name: 'toUser', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' },
      { indexed: false, internalType: 'uint8', name: 'level', type: 'uint8' },
    ],
    name: 'WorkingPaid',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'fromUser', type: 'address' },
      { indexed: true, internalType: 'address', name: 'toUser', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' },
      { indexed: false, internalType: 'uint256', name: 'queueId', type: 'uint256' },
      { indexed: false, internalType: 'uint16', name: 'positionIndex', type: 'uint16' },
    ],
    name: 'QueuePaid',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'missedUser', type: 'address' },
      { indexed: true, internalType: 'address', name: 'fromUser', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' },
      { indexed: false, internalType: 'uint8', name: 'reasonCode', type: 'uint8' },
    ],
    name: 'LapseInfo',
    type: 'event',
  },
];

const LAPSE_STORE_PATH = path.join(__dirname, 'lapse-index.json');
const SNAPSHOT_PATH = process.env.INCOME_SNAPSHOT_PATH || path.join(__dirname, 'income-snapshot.json');
const LAPSE_CHUNK_SIZE = Number(process.env.LAPSE_CHUNK_SIZE || 500);
const LAPSE_POLL_INTERVAL = Number(LAPSE_POLL_MS || 30000);
const GETLOGS_MAX_RETRIES = Number(process.env.GETLOGS_MAX_RETRIES || 3);
const RATE_LIMIT_DELAY_MS = Number(process.env.RATE_LIMIT_DELAY_MS || 750);
const RATE_LIMIT_COOLDOWN_MS = Number(process.env.RATE_LIMIT_COOLDOWN_MS || 60000);

const lapseIface = new ethers.utils.Interface(LAPSE_EVENTS);
const lapseTopics = [
  lapseIface.getEventTopic('DepositMade'),
  lapseIface.getEventTopic('WorkingPaid'),
  lapseIface.getEventTopic('QueuePaid'),
  lapseIface.getEventTopic('LapseInfo'),
];

const ADMIN_TX_EVENTS = [
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'fromUser', type: 'address' },
      { indexed: true, internalType: 'address', name: 'toUser', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' },
      { indexed: false, internalType: 'uint8', name: 'level', type: 'uint8' },
    ],
    name: 'WorkingPaid',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'fromUser', type: 'address' },
      { indexed: true, internalType: 'address', name: 'toUser', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' },
      { indexed: false, internalType: 'uint256', name: 'queueId', type: 'uint256' },
      { indexed: false, internalType: 'uint16', name: 'positionIndex', type: 'uint16' },
    ],
    name: 'QueuePaid',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'missedUser', type: 'address' },
      { indexed: true, internalType: 'address', name: 'fromUser', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' },
      { indexed: false, internalType: 'uint8', name: 'reasonCode', type: 'uint8' },
    ],
    name: 'LapseInfo',
    type: 'event',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'address', name: 'wallet', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'amount', type: 'uint256' },
    ],
    name: 'AdminPaid',
    type: 'event',
  },
];

const adminTxIface = new ethers.utils.Interface(ADMIN_TX_EVENTS);
const adminTxTopics = ADMIN_TX_EVENTS.map((evt) => adminTxIface.getEventTopic(evt.name));

const lapseStartBlockFallback = (latestBlock) => {
  const raw = LAPSE_START_BLOCK || DAPP_DEPLOY_BLOCK || VITE_DAPP_DEPLOY_BLOCK;
  if (!raw) {
    if (Number.isFinite(latestBlock)) {
      return Math.max(0, Number(latestBlock) - DEFAULT_LOOKBACK_BLOCKS);
    }
    return 0;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
};

const loadLapseStore = () => {
  if (!fs.existsSync(LAPSE_STORE_PATH)) {
    return {
      lastIndexedBlock: null,
      sponsors: {},
      directs: {},
      users: {},
      teamBackfilled: false,
      directDeposits: {},
      snapshotImportedAt: 0,
    };
  }
  try {
    const raw = fs.readFileSync(LAPSE_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    const users = parsed?.users && typeof parsed.users === 'object' ? parsed.users : {};
    const directDeposits =
      parsed?.directDeposits && typeof parsed.directDeposits === 'object' ? parsed.directDeposits : {};
    Object.keys(users).forEach((addr) => {
      const entry = users[addr] || {};
      if (!Array.isArray(entry.workingByLevel)) {
        entry.workingByLevel = Array(WORKING_LEVELS).fill('0');
      } else if (entry.workingByLevel.length < WORKING_LEVELS) {
        entry.workingByLevel = [
          ...entry.workingByLevel,
          ...Array(WORKING_LEVELS - entry.workingByLevel.length).fill('0'),
        ];
      }
      if (entry.latestLapse && typeof entry.latestLapse === 'object') {
        const latest = entry.latestLapse;
        entry.latestLapse = {
          amount: latest.amount?.toString?.() || '0',
          reasonCode: Number(latest.reasonCode ?? 0),
          fromUser: latest.fromUser ? String(latest.fromUser) : '',
          missedUser: latest.missedUser ? String(latest.missedUser) : '',
          txHash: latest.txHash ? String(latest.txHash) : '',
          blockNumber: Number(latest.blockNumber ?? 0),
          logIndex: Number(latest.logIndex ?? 0),
        };
      } else {
        entry.latestLapse = null;
      }
      const history = Array.isArray(entry.history) ? entry.history : [];
      entry.history = history
        .map((row) => ({
          txHash: row?.txHash ? String(row.txHash) : '',
          type: row?.type ? String(row.type) : '',
          amount: row?.amount !== undefined ? String(row.amount) : '0',
          amountBig: row?.amountBig !== undefined ? String(row.amountBig) : String(row?.amount ?? '0'),
          timestamp: Number(row?.timestamp ?? 0),
          blockNumber: Number(row?.blockNumber ?? 0),
          logIndex: Number(row?.logIndex ?? 0),
          info: row?.info ? String(row.info) : undefined,
          reasonCode: row?.reasonCode !== undefined ? Number(row.reasonCode) : undefined,
          fromUser: row?.fromUser ? String(row.fromUser) : '',
          missedUser: row?.missedUser ? String(row.missedUser) : '',
        }))
        .filter((row) => row.txHash && row.type)
        .slice(-HISTORY_LIMIT);
      users[addr] = entry;
    });
    return {
      lastIndexedBlock: Number.isFinite(Number(parsed?.lastIndexedBlock)) ? Number(parsed.lastIndexedBlock) : null,
      sponsors: parsed?.sponsors && typeof parsed.sponsors === 'object' ? parsed.sponsors : {},
      directs: parsed?.directs && typeof parsed.directs === 'object' ? parsed.directs : {},
      users,
      teamBackfilled: Boolean(parsed?.teamBackfilled),
      directDeposits,
      snapshotImportedAt: Number(parsed?.snapshotImportedAt ?? 0),
    };
  } catch (err) {
    console.error('Failed to load lapse store', err);
    return {
      lastIndexedBlock: null,
      sponsors: {},
      directs: {},
      users: {},
      teamBackfilled: false,
      directDeposits: {},
      snapshotImportedAt: 0,
    };
  }
};

let lapseStore = loadLapseStore();

const persistLapseStore = () => {
  try {
    fs.writeFileSync(LAPSE_STORE_PATH, JSON.stringify(lapseStore, null, 2));
  } catch (err) {
    console.error('Failed to persist lapse store', err);
  }
};

const normalizeAddress = (value) =>
  typeof value === 'string'
    ? value.toLowerCase()
    : value?.toString?.().toLowerCase?.() || '';

const toBigIntValue = (value) => {
  try {
    return BigInt(value?.toString?.() || '0');
  } catch {
    return 0n;
  }
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const isRateLimitError = (err) => {
  const code = err?.code ?? err?.error?.code;
  const msg = String(err?.message ?? err?.error?.message ?? '');
  return code === -32005 || /limit exceeded|rate limit/i.test(msg);
};

const isPrunedError = (err) => {
  const code = err?.code ?? err?.error?.code;
  const msg = String(err?.message ?? err?.error?.message ?? '');
  return code === -32001 || /pruned|history has been pruned/i.test(msg);
};

const PRUNED_RESULT = { pruned: true };

let rateLimitUntil = 0;
const getLogsWithRetry = async (params, label) => {
  if (Date.now() < rateLimitUntil) return null;
  let attempt = 0;
  // Basic retry to handle public RPC rate limits.
  while (attempt <= GETLOGS_MAX_RETRIES) {
    try {
      return await provider.getLogs(params);
    } catch (err) {
      if (isPrunedError(err)) {
        console.warn(`${label} history pruned for requested blocks; skipping old range.`);
        return PRUNED_RESULT;
      }
      attempt += 1;
      if (!isRateLimitError(err) || attempt > GETLOGS_MAX_RETRIES) {
        if (!isRateLimitError(err)) throw err;
        rateLimitUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
        console.warn(`${label} rate limited, pausing for ${RATE_LIMIT_COOLDOWN_MS}ms`);
        return null;
      }
      const delay = RATE_LIMIT_DELAY_MS * attempt;
      console.warn(`${label} rate limited, retrying in ${delay}ms`);
      await sleep(delay);
    }
  }
  console.warn(`${label} rate limited, giving up this cycle`);
  return null;
};

const ensureUser = (addr) => {
  if (!addr) return null;
  if (!lapseStore.users[addr]) {
    lapseStore.users[addr] = {
      totalDeposits: '0',
      queuePaid: '0',
      onchainWorking: '0',
      onchainQueue: '0',
      offchainWorking: '0',
      workingByLevel: Array(WORKING_LEVELS).fill('0'),
      latestLapse: null,
      history: [],
    };
  } else if (!Array.isArray(lapseStore.users[addr].workingByLevel)) {
    lapseStore.users[addr].workingByLevel = Array(WORKING_LEVELS).fill('0');
  } else if (lapseStore.users[addr].latestLapse === undefined) {
    lapseStore.users[addr].latestLapse = null;
  } else if (!Array.isArray(lapseStore.users[addr].history)) {
    lapseStore.users[addr].history = [];
  }
  return lapseStore.users[addr];
};

const addUserValue = (addr, field, amount) => {
  if (!addr || amount <= 0n) return;
  const entry = ensureUser(addr);
  if (!entry) return;
  const current = toBigIntValue(entry[field]);
  entry[field] = (current + amount).toString();
};

const addDirect = (sponsor, user) => {
  if (!sponsor || !user) return;
  if (!lapseStore.directs[sponsor]) lapseStore.directs[sponsor] = [];
  const list = lapseStore.directs[sponsor];
  if (!list.includes(user)) list.push(user);
};

const addWorkingLevel = (addr, level, amount) => {
  if (!addr || amount <= 0n || level < 1 || level > WORKING_LEVELS) return;
  const entry = ensureUser(addr);
  if (!entry) return;
  const idx = level - 1;
  const current = toBigIntValue(entry.workingByLevel[idx]);
  entry.workingByLevel[idx] = (current + amount).toString();
};

const addIncomeHistory = (addr, record) => {
  if (!addr || !record) return;
  const entry = ensureUser(addr);
  if (!entry) return;
  if (!Array.isArray(entry.history)) entry.history = [];
  entry.history.push(record);
  if (!HISTORY_UNLIMITED && entry.history.length > HISTORY_LIMIT) {
    entry.history = entry.history.slice(-HISTORY_LIMIT);
  }
};

const normalizeHistoryRecord = (record) => {
  if (!record || typeof record !== 'object') return null;
  const type = String(record.type || '');
  if (!['Deposit', 'Working', 'NonWorking', 'Lapsed'].includes(type)) return null;
  const txHash = String(record.txHash || '');
  if (!txHash) return null;
  const logIndex = Number(record.logIndex ?? 0);
  const blockNumber = Number(record.blockNumber ?? 0);
  let timestamp = Number(record.timestamp ?? 0);
  if (timestamp > 1_000_000_000_000) {
    timestamp = Math.floor(timestamp / 1000);
  }
  let amountBig = toBigIntValue(record.amountBig ?? 0n);
  let amount = record.amount !== undefined ? String(record.amount) : '';
  if (amountBig <= 0n && amount) {
    try {
      amountBig = ethers.utils.parseUnits(amount, DECIMALS);
    } catch {
      amountBig = 0n;
    }
  }
  if (!amount || amount === '0') {
    amount = ethers.utils.formatUnits(amountBig, DECIMALS);
  }
  return {
    txHash,
    type,
    amount,
    amountBig: amountBig.toString(),
    timestamp,
    blockNumber,
    logIndex,
    info: record.info ? String(record.info) : undefined,
    reasonCode: record.reasonCode !== undefined ? Number(record.reasonCode) : undefined,
    fromUser: record.fromUser ? String(record.fromUser) : undefined,
    missedUser: record.missedUser ? String(record.missedUser) : undefined,
  };
};

const mergeHistory = (existing, incoming) => {
  const map = new Map();
  (existing || []).forEach((row) => {
    if (!row?.txHash || !row?.type) return;
    map.set(`${row.txHash}-${row.type}-${Number(row.logIndex ?? 0)}`, row);
  });
  (incoming || []).forEach((row) => {
    if (!row?.txHash || !row?.type) return;
    const key = `${row.txHash}-${row.type}-${Number(row.logIndex ?? 0)}`;
    if (!map.has(key)) map.set(key, row);
  });
  return Array.from(map.values());
};

const importIncomeSnapshot = () => {
  if (!SNAPSHOT_PATH || !fs.existsSync(SNAPSHOT_PATH)) return false;
  let stat;
  try {
    stat = fs.statSync(SNAPSHOT_PATH);
  } catch {
    return false;
  }
  const mtime = Number(stat.mtimeMs || 0);
  if (lapseStore.snapshotImportedAt && mtime && lapseStore.snapshotImportedAt === mtime) {
    return false;
  }
  let raw;
  try {
    raw = fs.readFileSync(SNAPSHOT_PATH, 'utf8');
  } catch {
    return false;
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error('Income snapshot JSON invalid:', SNAPSHOT_PATH);
    return false;
  }

  const byAddress = {};
  if (Array.isArray(parsed)) {
    parsed.forEach((row) => {
      const addr = normalizeAddress(row?.address || row?.user);
      if (!addr) return;
      if (!byAddress[addr]) byAddress[addr] = [];
      byAddress[addr].push(row);
    });
  } else if (Array.isArray(parsed?.records)) {
    parsed.records.forEach((row) => {
      const addr = normalizeAddress(row?.address || row?.user);
      if (!addr) return;
      if (!byAddress[addr]) byAddress[addr] = [];
      byAddress[addr].push(row);
    });
  } else if (parsed?.byAddress && typeof parsed.byAddress === 'object') {
    Object.entries(parsed.byAddress).forEach(([addr, rows]) => {
      const key = normalizeAddress(addr);
      if (!key || !Array.isArray(rows)) return;
      if (!byAddress[key]) byAddress[key] = [];
      byAddress[key].push(...rows);
    });
  } else {
    console.error('Income snapshot format not recognized:', SNAPSHOT_PATH);
    return false;
  }

  let imported = 0;
  Object.entries(byAddress).forEach(([addr, rows]) => {
    const entry = ensureUser(addr);
    if (!entry) return;
    const normalized = rows
      .map((row) => normalizeHistoryRecord(row))
      .filter((row) => row !== null);
    if (!normalized.length) return;
    entry.history = mergeHistory(entry.history || [], normalized);
    imported += normalized.length;
  });
  lapseStore.snapshotImportedAt = mtime || Date.now();
  persistLapseStore();
  console.log(`Income snapshot imported (${imported} rows).`);
  return true;
};

importIncomeSnapshot();

const buildIncomeSnapshot = (address) => {
  const snapshot = { generatedAt: Date.now(), records: [] };
  const users = lapseStore.users || {};
  const addRows = (addr, rows) => {
    if (!Array.isArray(rows) || !rows.length) return;
    rows.forEach((row) => {
      const normalized = normalizeHistoryRecord(row);
      if (!normalized) return;
      snapshot.records.push({ address: addr, ...normalized });
    });
  };
  if (address) {
    const key = normalizeAddress(address);
    addRows(key, users[key]?.history || []);
    return snapshot;
  }
  Object.keys(users).forEach((addr) => addRows(addr, users[addr]?.history || []));
  return snapshot;
};

const updateLatestLapse = (missedUserKey, log, args) => {
  if (!missedUserKey || missedUserKey === ZERO_ADDRESS) return;
  const entry = ensureUser(missedUserKey);
  if (!entry) return;
  const blockNumber = Number(log?.blockNumber ?? 0);
  const logIndex = Number(log?.logIndex ?? 0);
  const prev = entry.latestLapse;
  const prevBlock = Number(prev?.blockNumber ?? 0);
  const prevIndex = Number(prev?.logIndex ?? 0);
  if (blockNumber < prevBlock || (blockNumber === prevBlock && logIndex < prevIndex)) return;
  entry.latestLapse = {
    amount: toBigIntValue(args?.amount).toString(),
    reasonCode: Number(args?.reasonCode ?? 0),
    fromUser: args?.fromUser?.toString?.() || '',
    missedUser: args?.missedUser?.toString?.() || '',
    txHash: log?.transactionHash || '',
    blockNumber,
    logIndex,
  };
};

const getLogsInChunks = async ({ fromBlock, toBlock, topics }) => {
  if (fromBlock > toBlock) return [];
  const logs = [];
  let cursor = fromBlock;
  while (cursor <= toBlock) {
    const end = Math.min(cursor + LAPSE_CHUNK_SIZE - 1, toBlock);
    const chunk = await getLogsWithRetry({
      address: RESOLVED_DAPP_ADDRESS,
      fromBlock: cursor,
      toBlock: end,
      topics,
    }, 'Lapse chunk');
    if (!chunk) return logs;
    if (chunk.pruned) {
      console.warn('Lapse chunk skipped due to pruned history.');
      return logs;
    }
    logs.push(...chunk);
    cursor = end + 1;
  }
  return logs;
};

const addMapValue = (map, key, amount) => {
  if (!key || amount <= 0n) return;
  map.set(key, (map.get(key) ?? 0n) + amount);
};

const getUplines = (userLower) => {
  const uplines = [];
  let current = userLower;
  const seen = new Set([current]);
  for (let idx = 0; idx < LEVEL_BPS.length; idx += 1) {
    const sponsor = normalizeAddress(lapseStore.sponsors[current]);
    if (!sponsor || sponsor === ZERO_ADDRESS || seen.has(sponsor)) break;
    uplines.push(sponsor);
    seen.add(sponsor);
    current = sponsor;
  }
  return uplines;
};

let lapseIndexing = false;
let teamBackfilling = false;

const backfillTeamData = async () => {
  if (teamBackfilling || lapseStore.teamBackfilled) return;
  teamBackfilling = true;
  try {
    const latestBlock = await provider.getBlockNumber();
    const startBlock = lapseStartBlockFallback(latestBlock);
    lapseStore.directs = {};
    Object.keys(lapseStore.users || {}).forEach((addr) => {
      const entry = ensureUser(addr);
      if (entry) entry.workingByLevel = Array(WORKING_LEVELS).fill('0');
    });
    let fromBlock = startBlock;
    while (fromBlock <= latestBlock) {
      const toBlock = Math.min(fromBlock + LAPSE_CHUNK_SIZE - 1, latestBlock);
      let logs = [];
      try {
        logs = await getLogsWithRetry({
          address: RESOLVED_DAPP_ADDRESS,
          fromBlock,
          toBlock,
          topics: [[lapseTopics[0], lapseTopics[1]]],
        }, 'Team backfill');
        if (!logs) break;
        if (logs.pruned) {
          lapseStore.teamBackfilled = true;
          persistLapseStore();
          break;
        }
      } catch (err) {
        console.error('Team backfill getLogs error', err);
        break;
      }
      logs.sort((a, b) => {
        if ((a.blockNumber || 0) !== (b.blockNumber || 0)) return (a.blockNumber || 0) - (b.blockNumber || 0);
        if ((a.transactionIndex || 0) !== (b.transactionIndex || 0)) {
          return (a.transactionIndex || 0) - (b.transactionIndex || 0);
        }
        return (a.logIndex || 0) - (b.logIndex || 0);
      });
      for (const log of logs) {
        let parsed;
        try {
          parsed = lapseIface.parseLog(log);
        } catch {
          continue;
        }
        const name = parsed?.name;
        const args = parsed?.args || {};
        if (name === 'DepositMade') {
          const user = normalizeAddress(args.user);
          const sponsor = normalizeAddress(args.sponsor);
          if (user && sponsor) addDirect(sponsor, user);
        }
        if (name === 'WorkingPaid') {
          const toUser = normalizeAddress(args.toUser);
          const level = Number(args.level ?? 0);
          const amount = toBigIntValue(args.amount);
          addWorkingLevel(toUser, level, amount);
        }
      }
      fromBlock = toBlock + 1;
    }
    lapseStore.teamBackfilled = true;
    persistLapseStore();
  } catch (err) {
    console.error('Team backfill error', err);
  } finally {
    teamBackfilling = false;
  }
};

const indexLapseTotals = async () => {
  if (lapseIndexing) return;
  if (teamBackfilling) return;
  lapseIndexing = true;
  try {
    const latestBlock = await provider.getBlockNumber();
    if (lapseStore.lastIndexedBlock !== null && Number(lapseStore.lastIndexedBlock) > Number(latestBlock)) {
      console.warn('Lapse indexer lastIndexedBlock ahead of chain; resetting.');
      lapseStore.lastIndexedBlock = null;
      persistLapseStore();
    }
    const startBlock = lapseStore.lastIndexedBlock !== null
      ? lapseStore.lastIndexedBlock + 1
      : lapseStartBlockFallback(latestBlock);
    if (startBlock > latestBlock) return;
    let fromBlock = startBlock;
    while (fromBlock <= latestBlock) {
      const toBlock = Math.min(fromBlock + LAPSE_CHUNK_SIZE - 1, latestBlock);
      let logs = [];
      try {
        logs = await getLogsWithRetry({
          address: RESOLVED_DAPP_ADDRESS,
          fromBlock,
          toBlock,
          topics: [lapseTopics],
        }, 'Lapse indexer');
        if (!logs) break;
        if (logs.pruned) {
          lapseStore.lastIndexedBlock = Math.max(0, Number(latestBlock) - DEFAULT_LOOKBACK_BLOCKS);
          persistLapseStore();
          break;
        }
      } catch (err) {
        console.error('Lapse indexer getLogs error', err);
        break;
      }
      logs.sort((a, b) => {
        if ((a.blockNumber || 0) !== (b.blockNumber || 0)) return (a.blockNumber || 0) - (b.blockNumber || 0);
        if ((a.transactionIndex || 0) !== (b.transactionIndex || 0)) {
          return (a.transactionIndex || 0) - (b.transactionIndex || 0);
        }
        return (a.logIndex || 0) - (b.logIndex || 0);
      });

      const txMap = new Map();
      for (const log of logs) {
        let parsed;
        try {
          parsed = lapseIface.parseLog(log);
        } catch {
          continue;
        }
        const name = parsed?.name;
        if (!name) continue;
        const txHash = log.transactionHash || '';
        if (!txHash) continue;
        const args = parsed.args || {};
        const timestamp = log.blockNumber ? await getBlockTimestamp(log.blockNumber) : 0;
        const blockNumber = Number(log.blockNumber ?? 0);
        const logIndex = Number(log.logIndex ?? 0);
        const addHistoryFor = (userKey, type, amount, extra = {}) => {
          if (!userKey) return;
          const amt = toBigIntValue(amount);
          if (amt <= 0n) return;
          addIncomeHistory(userKey, {
            txHash,
            type,
            amount: ethers.utils.formatUnits(amt, DECIMALS),
            amountBig: amt.toString(),
            timestamp,
            blockNumber,
            logIndex,
            ...extra,
          });
        };
        if (!txMap.has(txHash)) {
          txMap.set(txHash, { deposits: [], working: [], queue: [], lapse: [] });
        }
        const entry = txMap.get(txHash);
        if (name === 'DepositMade') {
          const userKey = normalizeAddress(args.user);
          addHistoryFor(userKey, 'Deposit', args.amount);
          entry.deposits.push(args);
        }
        if (name === 'WorkingPaid') {
          const userKey = normalizeAddress(args.toUser);
          addHistoryFor(userKey, 'Working', args.amount);
          entry.working.push(args);
        }
        if (name === 'QueuePaid') {
          const userKey = normalizeAddress(args.toUser);
          addHistoryFor(userKey, 'NonWorking', args.amount);
          entry.queue.push(args);
        }
        if (name === 'LapseInfo') {
          const missedUser = normalizeAddress(args.missedUser);
          updateLatestLapse(missedUser, log, args);
          addHistoryFor(missedUser, 'Lapsed', args.amount, {
            reasonCode: Number(args.reasonCode ?? 0),
            fromUser: args.fromUser?.toString?.() || '',
            missedUser: args.missedUser?.toString?.() || '',
          });
          entry.lapse.push(args);
        }
      }

      for (const entry of txMap.values()) {
        const expectedByUser = new Map();
        const paidByUser = new Map();
        const onchainWorkingByUser = new Map();

        entry.deposits.forEach((args) => {
          const user = normalizeAddress(args.user);
          const sponsor = normalizeAddress(args.sponsor);
          const amount = toBigIntValue(args.amount);
          if (user && sponsor) {
            lapseStore.sponsors[user] = sponsor;
            addDirect(sponsor, user);
          }
          if (user && amount > 0n) {
            addUserValue(user, 'totalDeposits', amount);
            const uplines = getUplines(user);
            uplines.forEach((upline, idx) => {
              const bps = LEVEL_BPS[idx] ?? 0n;
              if (bps <= 0n) return;
              const expected = (amount * bps) / BPS_DENOM;
              if (expected > 0n) addMapValue(expectedByUser, upline, expected);
            });
          }
        });

        entry.working.forEach((args) => {
          const toUser = normalizeAddress(args.toUser);
          const amount = toBigIntValue(args.amount);
          const level = Number(args.level ?? 0);
          addMapValue(paidByUser, toUser, amount);
          if (toUser && amount > 0n) {
            addWorkingLevel(toUser, level, amount);
          }
        });

        entry.queue.forEach((args) => {
          const fromUser = normalizeAddress(args.fromUser);
          const amount = toBigIntValue(args.amount);
          addUserValue(fromUser, 'queuePaid', amount);
        });

        entry.lapse.forEach((args) => {
          const missedUser = normalizeAddress(args.missedUser);
          const amount = toBigIntValue(args.amount);
          const reason = Number(args.reasonCode ?? 0);
          if (!missedUser || amount <= 0n) return;
          if (reason === 2) {
            addUserValue(missedUser, 'onchainQueue', amount);
          } else {
            addUserValue(missedUser, 'onchainWorking', amount);
            addMapValue(onchainWorkingByUser, missedUser, amount);
          }
        });

        expectedByUser.forEach((expected, user) => {
          const paid = paidByUser.get(user) ?? 0n;
          const missing = expected > paid ? expected - paid : 0n;
          if (missing <= 0n) return;
          const onchain = onchainWorkingByUser.get(user) ?? 0n;
          const delta = missing > onchain ? missing - onchain : 0n;
          addUserValue(user, 'offchainWorking', delta);
        });
      }

      lapseStore.lastIndexedBlock = toBlock;
      persistLapseStore();
      fromBlock = toBlock + 1;
    }
  } catch (err) {
    console.error('Lapse indexer error', err);
  } finally {
    lapseIndexing = false;
  }
};

setInterval(() => {
  indexLapseTotals();
}, LAPSE_POLL_INTERVAL);
backfillTeamData();
indexLapseTotals();

app.get('/user/:address', async (req, res) => {
  try {
    const addr = req.params.address;
    const [userStruct, pending] = await Promise.all([dapp.users(addr), dapp.pendingWithdraw(addr)]);
    res.json({
      address: addr,
      totalDeposits: ethers.utils.formatUnits(userStruct.totalDeposits, DECIMALS),
      workingIncome: ethers.utils.formatUnits(userStruct.workingIncome, DECIMALS),
      queueIncome: ethers.utils.formatUnits(userStruct.queueIncome, DECIMALS),
      totalIncome: ethers.utils.formatUnits(userStruct.totalIncome, DECIMALS),
      pending: ethers.utils.formatUnits(pending, DECIMALS)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch user data' });
  }
});

app.get('/stats', async (_req, res) => {
  try {
    const qCount = await dapp.queueCount();
    res.json({
      queueCount: qCount.toString(),
      dappAddress: RESOLVED_DAPP_ADDRESS
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

const normalizeDateStart = (value) => {
  if (!value || typeof value !== 'string') return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor(date.getTime() / 1000);
};

const normalizeDateEnd = (value) => {
  if (!value || typeof value !== 'string') return null;
  const date = new Date(`${value}T23:59:59.999Z`);
  if (Number.isNaN(date.getTime())) return null;
  return Math.floor(date.getTime() / 1000);
};

const filterNonworkingEvents = ({ user, from, to }) => {
  const fromTs = normalizeDateStart(from);
  const toTs = normalizeDateEnd(to);
  const userNorm = typeof user === 'string' ? user.toLowerCase() : '';
  return (nonworkingStore.events || []).filter((evt) => {
    if (userNorm) {
      const missed = (evt.missedUser || '').toLowerCase();
      const fromUser = (evt.fromUser || '').toLowerCase();
      if (missed !== userNorm && fromUser !== userNorm) return false;
    }
    if (fromTs !== null && (evt.timestamp || 0) < fromTs) return false;
    if (toTs !== null && (evt.timestamp || 0) > toTs) return false;
    return true;
  });
};

const getUserLapseTotals = (address) => {
  const key = typeof address === 'string' ? address.toLowerCase() : '';
  const entry = (lapseStore.users || {})[key] || {};
  const latestLapse = entry.latestLapse && typeof entry.latestLapse === 'object'
    ? entry.latestLapse
    : null;
  const totalDeposits = toBigIntValue(entry.totalDeposits);
  const queuePaid = toBigIntValue(entry.queuePaid);
  const logWorking = toBigIntValue(entry.onchainWorking);
  const logQueue = toBigIntValue(entry.onchainQueue);
  const offchainWorking = toBigIntValue(entry.offchainWorking);
  const expectedQueue = (totalDeposits * NONWORK_TOTAL_BPS) / BPS_DENOM;
  const offchainQueue = expectedQueue > queuePaid ? expectedQueue - queuePaid : 0n;
  return {
    logWorking,
    logQueue,
    offchainWorking,
    offchainQueue,
    working: logWorking + offchainWorking,
    queue: logQueue + offchainQueue,
    latestLapse,
  };
};

const computeTeamLevels = (address) => {
  const levels = Array(WORKING_LEVELS).fill(0);
  if (!address) return levels;
  const addrLower = address.toLowerCase();
  const seen = new Set();
  let frontier = (lapseStore.directs[addrLower] || []).map((a) => String(a).toLowerCase());
  for (let level = 0; level < WORKING_LEVELS && frontier.length; level += 1) {
    const next = [];
    frontier.forEach((child) => {
      if (!child || seen.has(child)) return;
      seen.add(child);
      levels[level] += 1;
      const kids = lapseStore.directs[child] || [];
      kids.forEach((kid) => {
        const k = String(kid).toLowerCase();
        if (k && !seen.has(k)) next.push(k);
      });
    });
    frontier = next;
  }
  return levels;
};

const chunkArray = (list, size) => {
  const out = [];
  for (let i = 0; i < list.length; i += size) {
    out.push(list.slice(i, i + size));
  }
  return out;
};

const extractUserBasicDeposit = (row, fallbackAddr) => {
  if (!row) {
    return { user: normalizeAddress(fallbackAddr), totalDeposits: 0n };
  }
  const user = normalizeAddress(row.user ?? row[0] ?? fallbackAddr);
  const totalDeposits = toBigIntValue(row.totalDeposits ?? row[6] ?? 0n);
  return { user, totalDeposits };
};

const fetchDirectDepositsFromChain = async (addresses) => {
  const deposits = {};
  let source = 'batch';
  const batches = chunkArray(addresses, Math.max(1, DIRECT_DEPOSIT_BATCH_SIZE));
  for (const batch of batches) {
    let rows = null;
    try {
      rows = await dapp.getUsersBasic(batch);
    } catch (err) {
      source = 'core';
      rows = null;
    }
    if (Array.isArray(rows)) {
      rows.forEach((row, idx) => {
        const fallback = batch[idx];
        const { user, totalDeposits } = extractUserBasicDeposit(row, fallback);
        if (!user) return;
        deposits[user] = totalDeposits.toString();
      });
      continue;
    }
    const results = await Promise.all(
      batch.map((addr) =>
        dapp.users(addr).catch(() => null)
      )
    );
    results.forEach((row, idx) => {
      const fallback = batch[idx];
      const user = normalizeAddress(fallback);
      if (!user) return;
      const totalDeposits = toBigIntValue(row?.totalDeposits ?? row?.[0] ?? 0n);
      deposits[user] = totalDeposits.toString();
    });
  }
  return { deposits, source };
};

const resolveDirectDeposits = async (directs) => {
  const directDeposits = {};
  const missing = [];
  const now = Date.now();
  directs.forEach((addr) => {
    const key = normalizeAddress(addr);
    if (!key) return;
    const cached = lapseStore.directDeposits?.[key];
    if (cached) {
      const cachedValue = typeof cached === 'object' ? cached.value : cached;
      const updatedAt = typeof cached === 'object' ? Number(cached.updatedAt ?? 0) : 0;
      const fresh = DIRECT_DEPOSIT_TTL_MS <= 0 || (updatedAt && now - updatedAt < DIRECT_DEPOSIT_TTL_MS);
      if (cachedValue !== undefined && fresh) {
        directDeposits[key] = cachedValue.toString?.() || String(cachedValue);
        return;
      }
    }
    missing.push(addr);
  });

  let source = 'cache';
  if (missing.length) {
    const { deposits, source: fetchedSource } = await fetchDirectDepositsFromChain(missing);
    source = fetchedSource;
    Object.entries(deposits).forEach(([addr, value]) => {
      const key = normalizeAddress(addr);
      if (!key) return;
      directDeposits[key] = value;
      if (!lapseStore.directDeposits) lapseStore.directDeposits = {};
      lapseStore.directDeposits[key] = { value, updatedAt: now };
    });
    if (Object.keys(deposits).length) {
      persistLapseStore();
    }
  }

  return { directDeposits, source };
};

app.get('/api/user-lapse', (req, res) => {
  try {
    const address = typeof req.query.address === 'string' ? req.query.address : '';
    if (!address) {
      res.status(400).json({ error: 'Missing address' });
      return;
    }
    const totals = getUserLapseTotals(address);
    res.json({
      address,
      logWorking: totals.logWorking.toString(),
      logQueue: totals.logQueue.toString(),
      offchainWorking: totals.offchainWorking.toString(),
      offchainQueue: totals.offchainQueue.toString(),
      working: totals.working.toString(),
      queue: totals.queue.toString(),
      latestLapse: totals.latestLapse ?? null,
      lastIndexedBlock: lapseStore.lastIndexedBlock,
      ok: true,
    });
  } catch (err) {
    console.error('Failed to fetch user lapse totals', err);
    res.status(500).json({ error: 'Failed to fetch user lapse totals' });
  }
});

app.get('/api/income-history', (req, res) => {
  try {
    const address = typeof req.query.address === 'string' ? req.query.address : '';
    if (!address) {
      res.status(400).json({ error: 'Missing address' });
      return;
    }
    const key = normalizeAddress(address);
    const entry = (lapseStore.users || {})[key] || {};
    const history = Array.isArray(entry.history) ? entry.history : [];
    const typeRaw = typeof req.query.type === 'string' ? req.query.type : '';
    const allowedTypes = new Set(['Deposit', 'Working', 'NonWorking', 'Lapsed']);
    const typeFilter = allowedTypes.has(typeRaw) ? typeRaw : '';
    const limitRaw = Number(req.query.limit ?? (HISTORY_UNLIMITED ? 0 : HISTORY_LIMIT));
    const maxLimit = HISTORY_UNLIMITED ? history.length : HISTORY_LIMIT;
    const desired = Number.isFinite(limitRaw) ? limitRaw : maxLimit;
    const limit = desired <= 0 ? maxLimit : Math.min(desired, maxLimit);
    const pageRaw = Number(req.query.page ?? 0);
    const page = Number.isFinite(pageRaw) ? Math.max(0, Math.floor(pageRaw)) : 0;
    const cursorRaw = typeof req.query.cursor === 'string' ? req.query.cursor : '';

    const sorted = [...history]
      .sort((a, b) => {
        const aBlock = Number(a?.blockNumber ?? 0);
        const bBlock = Number(b?.blockNumber ?? 0);
        if (aBlock !== bBlock) return bBlock - aBlock;
        const aIndex = Number(a?.logIndex ?? 0);
        const bIndex = Number(b?.logIndex ?? 0);
        if (aIndex !== bIndex) return bIndex - aIndex;
        return Number(b?.timestamp ?? 0) - Number(a?.timestamp ?? 0);
      });

    let filtered = typeFilter ? sorted.filter((row) => row?.type === typeFilter) : sorted;
    if (cursorRaw) {
      const [cBlock, cIndex, cTs] = cursorRaw.split(':').map((v) => Number(v));
      filtered = sorted.filter((row) => {
        const b = Number(row?.blockNumber ?? 0);
        const i = Number(row?.logIndex ?? 0);
        const t = Number(row?.timestamp ?? 0);
        if (b < cBlock) return true;
        if (b > cBlock) return false;
        if (i < cIndex) return true;
        if (i > cIndex) return false;
        return t < cTs;
      });
    } else if (page > 0) {
      const start = (page - 1) * limit;
      filtered = filtered.slice(start);
    }

    const records = filtered.slice(0, limit);
    const last = records[records.length - 1];
    const nextCursor = last
      ? `${Number(last.blockNumber ?? 0)}:${Number(last.logIndex ?? 0)}:${Number(last.timestamp ?? 0)}`
      : '';
    res.json({
      ok: true,
      address: key,
      records,
      lastIndexedBlock: lapseStore.lastIndexedBlock,
      nextCursor,
      hasMore: Boolean(nextCursor) && filtered.length > limit,
    });
  } catch (err) {
    console.error('Failed to fetch income history', err);
    res.status(500).json({ error: 'Failed to fetch income history' });
  }
});

app.get('/api/indexer-status', async (_req, res) => {
  try {
    const latestBlock = await provider.getBlockNumber();
    const lastIndexedBlock = Number(lapseStore.lastIndexedBlock ?? 0);
    const effectiveIndexed = Math.min(lastIndexedBlock || 0, Number(latestBlock));
    const remaining = Math.max(0, Number(latestBlock) - effectiveIndexed);
    res.json({
      ok: true,
      latestBlock,
      lastIndexedBlock,
      effectiveIndexed,
      remaining,
      resetRequired: lastIndexedBlock > Number(latestBlock),
    });
  } catch (err) {
    console.error('Failed to fetch indexer status', err);
    res.status(500).json({ error: 'Failed to fetch indexer status' });
  }
});

app.get('/api/income-snapshot', (req, res) => {
  try {
    const address = typeof req.query.address === 'string' ? req.query.address : '';
    const write = String(req.query.write || 'false').toLowerCase() === 'true';
    const snapshot = buildIncomeSnapshot(address);
    if (write && SNAPSHOT_PATH) {
      fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2));
    }
    res.json({
      ok: true,
      address: address || null,
      count: snapshot.records.length,
      path: SNAPSHOT_PATH || null,
      snapshot,
    });
  } catch (err) {
    console.error('Failed to build income snapshot', err);
    res.status(500).json({ error: 'Failed to build income snapshot' });
  }
});

app.get('/api/admin-transactions', async (req, res) => {
  try {
    const latestBlock = await provider.getBlockNumber();
    const limitRaw = Number(req.query.limit ?? 500);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(limitRaw, 2000)) : 500;
    const fromRaw = Number(req.query.fromBlock ?? 0);
    const fromBlock = Number.isFinite(fromRaw) && fromRaw > 0
      ? fromRaw
      : Math.max(0, Number(latestBlock) - ADMIN_TX_LOOKBACK_BLOCKS);
    const toRaw = Number(req.query.toBlock ?? 0);
    const toBlock = Number.isFinite(toRaw) && toRaw > 0 ? toRaw : Number(latestBlock);

    const logs = [];
    let cursor = fromBlock;
    while (cursor <= toBlock) {
      const end = Math.min(cursor + LAPSE_CHUNK_SIZE - 1, toBlock);
      const chunk = await getLogsWithRetry({
        address: RESOLVED_DAPP_ADDRESS,
        fromBlock: cursor,
        toBlock: end,
        topics: [adminTxTopics],
      }, 'AdminTransactions');
      if (!chunk) break;
      if (chunk.pruned) break;
      logs.push(...chunk);
      cursor = end + 1;
      if (logs.length >= limit * 5) break;
    }

    const rows = [];
    for (const log of logs) {
      let parsed;
      try {
        parsed = adminTxIface.parseLog(log);
      } catch {
        continue;
      }
      const name = parsed?.name;
      const args = parsed?.args || {};
      const base = {
        txHash: log.transactionHash,
        logIndex: Number(log.logIndex ?? 0),
        blockNumber: Number(log.blockNumber ?? 0),
        amount: toBigIntValue(args.amount),
      };
      if (name === 'WorkingPaid') {
        const level = Number(args.level ?? 0);
        rows.push({
          ...base,
          type: 'To User',
          info: `Working${level > 0 ? ` | Level ${level}` : ''}${args.fromUser ? ` | from ${args.fromUser}` : ''}${args.toUser ? ` | to ${args.toUser}` : ''}`,
          fromUser: args.fromUser,
          toUser: args.toUser,
        });
      }
      if (name === 'QueuePaid') {
        const queueId = Number(args.queueId ?? 0);
        const pos = Number(args.positionIndex ?? 0);
        rows.push({
          ...base,
          type: 'To User',
          info: `Queue${queueId ? ` #${queueId}` : ''}${pos ? ` | Pos #${pos}` : ''}${args.fromUser ? ` | from ${args.fromUser}` : ''}${args.toUser ? ` | to ${args.toUser}` : ''}`,
          fromUser: args.fromUser,
          toUser: args.toUser,
        });
      }
      if (name === 'LapseInfo') {
        rows.push({
          ...base,
          type: 'Lapsed to Admin/Company',
          info: `${args.reasonCode !== undefined ? `Reason ${Number(args.reasonCode)}` : 'Lapse'}${args.missedUser ? ` | missed ${args.missedUser}` : ''}${args.fromUser ? ` | from ${args.fromUser}` : ''}`,
          fromUser: args.fromUser,
          missedUser: args.missedUser,
          reasonCode: Number(args.reasonCode ?? 0),
        });
      }
      if (name === 'AdminPaid') {
        rows.push({
          ...base,
          type: 'To Admin/Company',
          info: `AdminPaid${args.wallet ? ` | wallet ${args.wallet}` : ''}`,
          wallet: args.wallet,
        });
      }
    }

    const uniqueBlocks = Array.from(new Set(rows.map((r) => r.blockNumber).filter(Boolean)));
    const blockMap = new Map();
    for (const bn of uniqueBlocks) {
      try {
        const blk = await provider.getBlock(bn);
        blockMap.set(bn, Number(blk.timestamp));
      } catch {
        blockMap.set(bn, 0);
      }
    }

    const withTs = rows.map((r) => ({ ...r, timestamp: blockMap.get(r.blockNumber) || 0 }));
    withTs.sort((a, b) => {
      if ((a.timestamp || 0) === (b.timestamp || 0)) {
        return Number(b.logIndex ?? 0) - Number(a.logIndex ?? 0);
      }
      return (b.timestamp || 0) - (a.timestamp || 0);
    });

    res.json({
      ok: true,
      rows: withTs.slice(0, limit),
      total: withTs.length,
      fromBlock,
      toBlock,
    });
  } catch (err) {
    console.error('Admin transactions error', err);
    res.status(500).json({ error: 'Failed to load admin transactions' });
  }
});

app.get('/api/team', async (req, res) => {
  try {
    const address = typeof req.query.user === 'string'
      ? req.query.user
      : typeof req.query.address === 'string'
        ? req.query.address
        : '';
    if (!address) {
      res.status(400).json({ error: 'Missing user' });
      return;
    }
    const key = address.toLowerCase();
    let directs = (lapseStore.directs[key] || []).map((addr) => String(addr));
    let directCount = directs.length;
    let directCountKnown = directs.length > 0;
    let teamLevels = computeTeamLevels(address);
    const indexerTeamTotal = teamLevels.reduce((sum, value) => sum + Number(value ?? 0), 0);
    let directSource = directs.length ? 'indexer' : 'none';
    let directCountSource = directCountKnown ? 'indexer' : 'none';
    let teamSource = teamLevels.some((value) => Number(value) > 0) ? 'indexer' : 'none';
    let onchainTeamLevels = null;
    let onchainTeamSource = '';
    let onchainDirectCount = null;
    if (reader) {
      try {
        const directCountRaw = await reader.getUserDirectCount(address);
        onchainDirectCount = Number(directCountRaw ?? 0n);
        directCountKnown = true;
        directCountSource = 'reader';
      } catch {
        // ignore reader direct count failures
      }
      try {
        const teamLevelsRaw = await reader.getUserTeamLevelCounts(address);
        if (Array.isArray(teamLevelsRaw)) {
          onchainTeamLevels = teamLevelsRaw.map((value) => Number(value ?? 0));
          onchainTeamSource = 'reader';
        }
      } catch {
        // ignore reader team count failures
      }
    }
    try {
      const onchainDirects = await dapp.getUserDirectReferrals(address);
      if (Array.isArray(onchainDirects)) {
        directs = onchainDirects.map((addr) => String(addr));
        directCount = directs.length;
        directCountKnown = true;
        directSource = 'core';
        directCountSource = 'core';
        if (directs.length) {
          lapseStore.directs[key] = directs.map((addr) => String(addr).toLowerCase());
          persistLapseStore();
        }
      }
    } catch {
      // ignore on-chain direct referral failures
    }
    if (onchainDirectCount === null) {
      try {
        const directCountRaw = await dapp.getUserDirectCount(address);
        onchainDirectCount = Number(directCountRaw ?? 0n);
        directCountKnown = true;
        directCountSource = 'core';
      } catch {
        // ignore on-chain count failures
      }
    }
    if (onchainDirectCount !== null) {
      directCount = onchainDirectCount;
    }
    if (!onchainTeamLevels) {
      try {
        const teamLevelsRaw = await dapp.getUserTeamLevelCountsPublic(address);
        if (Array.isArray(teamLevelsRaw)) {
          onchainTeamLevels = teamLevelsRaw.map((value) => Number(value ?? 0));
          onchainTeamSource = 'core';
        }
      } catch {
        // ignore public team count failures
      }
    }
    if (!onchainTeamLevels) {
      try {
        const teamLevelsRaw = await dapp.getUserTeamLevelCounts(address);
        if (Array.isArray(teamLevelsRaw)) {
          onchainTeamLevels = teamLevelsRaw.map((value) => Number(value ?? 0));
          onchainTeamSource = 'core';
        }
      } catch {
        // ignore owner-only team count failures
      }
    }
    if (onchainTeamLevels) {
      const onchainTeamTotal = onchainTeamLevels.reduce((sum, value) => sum + Number(value ?? 0), 0);
      if (onchainTeamTotal >= indexerTeamTotal) {
        teamLevels = onchainTeamLevels;
        teamSource = onchainTeamSource || teamSource;
      }
    }

    if (!SKIP_TEAM_LOG_SCAN && !directs.length && (!directCountKnown || directCount > 0)) {
      try {
        const latestBlock = await provider.getBlockNumber();
        const startBlock = lapseStartBlockFallback(latestBlock);
        const sponsorTopic = ethers.utils.hexZeroPad(address, 32);
        const logs = await getLogsInChunks({
          fromBlock: startBlock,
          toBlock: latestBlock,
          topics: [lapseTopics[0], null, sponsorTopic],
        });
        directs = Array.from(new Set(
          logs.map((log) => {
            try {
              const parsed = lapseIface.parseLog(log);
              return parsed?.args?.user ? String(parsed.args.user) : '';
            } catch {
              return '';
            }
          }).filter((addr) => addr)
        ));
        if (directs.length) {
          lapseStore.directs[key] = directs.map((addr) => addr.toLowerCase());
          persistLapseStore();
          directSource = 'indexer';
          directCountSource = 'indexer';
        }
      } catch (err) {
        console.error('Failed to scan direct referrals', err);
      }
    }
    if (!directCountKnown && directs.length) {
      directCount = directs.length;
    }
    if (directs.length && directCount < directs.length) {
      directCount = directs.length;
    }

    let directDeposits = {};
    let directDepositSource = 'none';
    if (directs.length) {
      try {
        const depositResult = await resolveDirectDeposits(directs);
        directDeposits = depositResult.directDeposits || {};
        directDepositSource = depositResult.source || 'cache';
      } catch (err) {
        console.error('Failed to resolve direct deposits', err);
      }
    }

    const entry = (lapseStore.users || {})[key] || {};
    const workingByLevel = Array.isArray(entry.workingByLevel)
      ? entry.workingByLevel.slice(0, WORKING_LEVELS)
      : Array(WORKING_LEVELS).fill('0');
    let totalEarned = workingByLevel.reduce((sum, value) => sum + toBigIntValue(value), 0n);
    let resolvedWorkingByLevel = workingByLevel;
    if (!SKIP_TEAM_LOG_SCAN && totalEarned === 0n) {
      try {
        const latestBlock = await provider.getBlockNumber();
        const startBlock = lapseStartBlockFallback(latestBlock);
        const toUserTopic = ethers.utils.hexZeroPad(address, 32);
        const logs = await getLogsInChunks({
          fromBlock: startBlock,
          toBlock: latestBlock,
          topics: [lapseTopics[1], null, toUserTopic],
        });
        const byLevel = Array(WORKING_LEVELS).fill(0n);
        logs.forEach((log) => {
          try {
            const parsed = lapseIface.parseLog(log);
            const args = parsed?.args || {};
            const level = Number(args.level ?? 0);
            const amount = toBigIntValue(args.amount);
            if (level >= 1 && level <= WORKING_LEVELS && amount > 0n) {
              byLevel[level - 1] += amount;
            }
          } catch {
            // ignore bad log
          }
        });
        resolvedWorkingByLevel = byLevel.map((value) => value.toString());
        totalEarned = byLevel.reduce((sum, value) => sum + value, 0n);
        const userEntry = ensureUser(key);
        if (userEntry) {
          userEntry.workingByLevel = resolvedWorkingByLevel;
          persistLapseStore();
        }
      } catch (err) {
        console.error('Failed to scan working earnings', err);
      }
    }
    if (totalEarned === 0n) {
      try {
        const userStruct = await dapp.users(address);
        const workingIncome = userStruct?.workingIncome ?? userStruct?.[1] ?? 0n;
        totalEarned = toBigIntValue(workingIncome);
      } catch {
        // ignore
      }
    }
    res.json({
      address,
      directs,
      directCount,
      directSource,
      directCountSource,
      directDeposits,
      directDepositSource,
      teamLevels,
      teamSource,
      levelEarned: resolvedWorkingByLevel,
      totalEarned: totalEarned.toString(),
      lastIndexedBlock: lapseStore.lastIndexedBlock,
      ok: true,
    });
  } catch (err) {
    console.error('Failed to fetch team data', err);
    res.status(500).json({ error: 'Failed to fetch team data' });
  }
});

app.get('/api/nonworking-missed', (req, res) => {
  try {
    const { user, from, to } = req.query;
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.max(1, Math.min(500, Number(req.query.limit || 25)));
    const filtered = filterNonworkingEvents({ user, from, to });
    filtered.sort((a, b) => {
      if ((b.timestamp || 0) !== (a.timestamp || 0)) return (b.timestamp || 0) - (a.timestamp || 0);
      if ((b.blockNumber || 0) !== (a.blockNumber || 0)) return (b.blockNumber || 0) - (a.blockNumber || 0);
      return (b.logIndex || 0) - (a.logIndex || 0);
    });
    const total = filtered.length;
    const start = (page - 1) * limit;
    const rows = filtered.slice(start, start + limit);
    res.json({ page, limit, total, rows });
  } catch (err) {
    console.error('Failed to fetch nonworking missed logs', err);
    res.status(500).json({ error: 'Failed to fetch nonworking missed logs' });
  }
});

app.get('/api/nonworking-missed/summary', (req, res) => {
  try {
    const { from, to } = req.query;
    const filtered = filterNonworkingEvents({ from, to });
    const byReason = {};
    const byDay = {};
    const byQueue = {};
    filtered.forEach((evt) => {
      const reasonKey = String(evt.missReason ?? 0);
      byReason[reasonKey] = (byReason[reasonKey] || 0) + 1;
      const dayKey = evt.timestamp
        ? new Date(evt.timestamp * 1000).toISOString().slice(0, 10)
        : 'unknown';
      byDay[dayKey] = (byDay[dayKey] || 0) + 1;
      const queueKey = String(evt.queueId ?? 0);
      byQueue[queueKey] = (byQueue[queueKey] || 0) + 1;
    });
    res.json({
      from: typeof from === 'string' ? from : null,
      to: typeof to === 'string' ? to : null,
      total: filtered.length,
      byReason,
      byDay,
      byQueue,
    });
  } catch (err) {
    console.error('Failed to build nonworking missed summary', err);
    res.status(500).json({ error: 'Failed to build nonworking missed summary' });
  }
});

const PORT = 4000;
app.listen(PORT, () => {
  console.log(`Backend API running on http://localhost:${PORT}`);
});
