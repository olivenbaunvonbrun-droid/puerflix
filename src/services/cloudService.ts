import { Channel, Category, KidProfile, ParentSettings, UserProfile } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CLOUD_USER_KEY = '@puerflix_cloud_user';

// Official PuerFlix Firebase Cloud Firestore configuration (puerflix-family)
const FIREBASE_PROJECT_ID = 'puerflix-family';
const FIREBASE_API_KEY = 'AIzaSyDHaYQ3zt8Q-ELpR9FC2eflT2jQw7sQ_Uk';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;

export interface CloudUserData {
  userProfile: UserProfile;
  channels: Channel[];
  playlists?: any[];
  categories: Category[];
  profiles?: KidProfile[];
  history: any[];
  settings: ParentSettings | null;
  updatedAt?: number;
}

/**
 * Pure-JS SHA-256 implementation so hashing works identically across
 * Web (HTTPS/HTTP), Android Hermes, and iOS without native crypto dependencies.
 */
function sha256(message: string): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  // UTF-8 encode
  const bytes: number[] = [];
  for (let i = 0; i < message.length; i++) {
    let c = message.charCodeAt(i);
    if (c < 0x80) {
      bytes.push(c);
    } else if (c < 0x800) {
      bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
    } else if (c < 0xd800 || c >= 0xe000) {
      bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    } else {
      i++;
      c = 0x10000 + (((c & 0x3ff) << 10) | (message.charCodeAt(i) & 0x3ff));
      bytes.push(
        0xf0 | (c >> 18),
        0x80 | ((c >> 12) & 0x3f),
        0x80 | ((c >> 6) & 0x3f),
        0x80 | (c & 0x3f)
      );
    }
  }

  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) bytes.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  bytes.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
  bytes.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

  const W = new Array<number>(64);
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] =
        ((bytes[offset + i * 4] << 24) |
          (bytes[offset + i * 4 + 1] << 16) |
          (bytes[offset + i * 4 + 2] << 8) |
          bytes[offset + i * 4 + 3]) >>>
        0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((W[i - 15] >>> 7) | (W[i - 15] << 25)) ^ ((W[i - 15] >>> 18) | (W[i - 15] << 14)) ^ (W[i - 15] >>> 3);
      const s1 = ((W[i - 2] >>> 17) | (W[i - 2] << 15)) ^ ((W[i - 2] >>> 19) | (W[i - 2] << 13)) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return H.map((v) => v.toString(16).padStart(8, '0')).join('');
}

function getAccountId(email: string): string {
  const normalized = email.trim().toLowerCase();
  return `acc_${sha256(normalized).slice(0, 32)}`;
}

function hashPassword(email: string, password: string): string {
  const normalized = email.trim().toLowerCase();
  return sha256(`puerflix_v1:${normalized}:${password}`);
}

interface FirestoreAccountDoc {
  passwordHash: string;
  updatedAt: number;
  data: CloudUserData;
}

async function readAccountDoc(accountId: string): Promise<FirestoreAccountDoc | null> {
  const url = `${FIRESTORE_BASE}/puerflix_accounts/${encodeURIComponent(accountId)}?key=${FIREBASE_API_KEY}`;
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Erro ao ler conta na nuvem (${res.status})`);
  }
  const doc = await res.json();
  const fields = doc?.fields;
  if (!fields?.payloadJson?.stringValue) return null;

  const data: CloudUserData = JSON.parse(fields.payloadJson.stringValue);
  return {
    passwordHash: fields.passwordHash?.stringValue || '',
    updatedAt: Number(fields.updatedAt?.integerValue || Date.now()),
    data,
  };
}

async function writeAccountDoc(accountId: string, passwordHash: string, data: CloudUserData): Promise<number> {
  const now = Date.now();
  const payloadToStore: CloudUserData = {
    ...data,
    updatedAt: now,
    userProfile: {
      ...data.userProfile,
      lastSyncedAt: now,
    },
  };

  const url = `${FIRESTORE_BASE}/puerflix_accounts/${encodeURIComponent(accountId)}?key=${FIREBASE_API_KEY}`;
  const body = {
    fields: {
      passwordHash: { stringValue: passwordHash },
      updatedAt: { integerValue: String(now) },
      payloadJson: { stringValue: JSON.stringify(payloadToStore) },
    },
  };

  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`Erro ao salvar dados na nuvem (${res.status})`);
  }

  return now;
}

export const CloudService = {
  async getCurrentUser(): Promise<UserProfile | null> {
    try {
      const data = await AsyncStorage.getItem(CLOUD_USER_KEY);
      if (data) {
        return JSON.parse(data);
      }
    } catch (e) {
      console.error('Error getting current cloud user:', e);
    }
    return null;
  },

  async setCurrentUser(profile: UserProfile | null): Promise<void> {
    try {
      if (profile) {
        await AsyncStorage.setItem(CLOUD_USER_KEY, JSON.stringify(profile));
      } else {
        await AsyncStorage.removeItem(CLOUD_USER_KEY);
      }
    } catch (e) {
      console.error('Error setting current cloud user:', e);
    }
  },

  /**
   * Sign in or create a cross-device PuerFlix Family Cloud Account (works on Web, PWA, Android APK, iOS, TV).
   */
  async loginWithGoogle(payload: {
    email: string;
    password?: string;
    name?: string;
    avatarUrl?: string;
    googleId?: string;
  }): Promise<{ user: UserProfile; data?: CloudUserData; isNewAccount?: boolean }> {
    const email = (payload.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new Error('Informe um e-mail válido para conectar sua conta.');
    }

    const password = (payload.password || '').trim();
    if (password.length < 4) {
      throw new Error('Digite uma senha de acesso (mínimo 4 caracteres) para proteger sua conta.');
    }

    const accountId = getAccountId(email);
    const computedHash = hashPassword(email, password);
    const existing = await readAccountDoc(accountId);

    if (existing) {
      if (existing.passwordHash && existing.passwordHash !== computedHash) {
        throw new Error('Senha incorreta para este e-mail. Verifique a senha cadastrada.');
      }

      const restoredUser: UserProfile = {
        ...existing.data.userProfile,
        id: accountId,
        email,
        name: payload.name?.trim() || existing.data.userProfile.name || email.split('@')[0],
        isLoggedIn: true,
        lastSyncedAt: existing.updatedAt,
      };

      await this.setCurrentUser(restoredUser);
      return { user: restoredUser, data: existing.data, isNewAccount: false };
    }

    // Create new cloud account
    const now = Date.now();
    const newUser: UserProfile = {
      id: accountId,
      email,
      name: payload.name?.trim() || email.split('@')[0] || 'Família PuerFlix',
      avatarUrl:
        payload.avatarUrl ||
        `https://api.dicebear.com/7.x/bottts/png?seed=${encodeURIComponent(email)}`,
      isLoggedIn: true,
      lastSyncedAt: now,
    };

    const initialData: CloudUserData = {
      userProfile: newUser,
      channels: [],
      categories: [],
      profiles: [],
      history: [],
      settings: null,
      updatedAt: now,
    };

    await writeAccountDoc(accountId, computedHash, initialData);
    await this.setCurrentUser(newUser);
    return { user: newUser, data: initialData, isNewAccount: true };
  },

  async logout(): Promise<void> {
    await this.setCurrentUser(null);
  },

  /**
   * Fetch all user data directly from Firestore Cloud database
   */
  async fetchUserData(userId: string): Promise<CloudUserData | null> {
    try {
      const doc = await readAccountDoc(userId);
      return doc ? doc.data : null;
    } catch (e) {
      console.error('Error fetching user data from cloud:', e);
      return null;
    }
  },

  /**
   * Sync local updates to Firestore Cloud database (merges cleanly with existing fields)
   */
  async syncToCloud(payload: {
    userId: string;
    channels?: Channel[];
    categories?: Category[];
    profiles?: KidProfile[];
    settings?: ParentSettings;
    history?: any[];
  }): Promise<number | null> {
    try {
      if (!payload.userId) return null;
      const existing = await readAccountDoc(payload.userId);
      const currentUser = await this.getCurrentUser();

      const baseData: CloudUserData = existing?.data || {
        userProfile: currentUser || {
          id: payload.userId,
          name: 'Família PuerFlix',
          email: '',
          isLoggedIn: true,
        },
        channels: [],
        categories: [],
        profiles: [],
        history: [],
        settings: null,
      };

      const merged: CloudUserData = {
        ...baseData,
        userProfile: currentUser ? { ...baseData.userProfile, ...currentUser } : baseData.userProfile,
        channels: payload.channels !== undefined ? payload.channels : baseData.channels,
        categories: payload.categories !== undefined ? payload.categories : baseData.categories,
        profiles: payload.profiles !== undefined ? payload.profiles : baseData.profiles,
        settings: payload.settings !== undefined ? payload.settings : baseData.settings,
        history: payload.history !== undefined ? payload.history : baseData.history,
      };

      const timestamp = await writeAccountDoc(
        payload.userId,
        existing?.passwordHash || '',
        merged
      );

      if (currentUser) {
        await this.setCurrentUser({ ...currentUser, lastSyncedAt: timestamp });
      }
      return timestamp;
    } catch (e) {
      console.error('Error syncing to cloud:', e);
      return null;
    }
  },

  /**
   * Create shareable code and link for channels list (stored in Firestore)
   */
  async createShareCode(
    channels: Channel[],
    sharedBy: string = 'Pais PuerFlix'
  ): Promise<{ code: string; shareUrl: string }> {
    const code = 'PF-' + Math.random().toString(36).substring(2, 8).toUpperCase();
    const url = `${FIRESTORE_BASE}/puerflix_shares/${encodeURIComponent(code)}?key=${FIREBASE_API_KEY}`;
    const shareObj = {
      channels,
      sharedBy,
      createdAt: Date.now(),
    };

    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          payloadJson: { stringValue: JSON.stringify(shareObj) },
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Erro ao gerar compartilhamento (${res.status})`);
    }

    return {
      code,
      shareUrl: `https://puerflix.vercel.app/?import=${encodeURIComponent(code)}`,
    };
  },

  /**
   * Get shared channels by code from Firestore
   */
  async getSharedChannels(
    code: string
  ): Promise<{ channels: Channel[]; sharedBy: string; createdAt: number } | null> {
    try {
      const cleanCode = code.trim().toUpperCase();
      const url = `${FIRESTORE_BASE}/puerflix_shares/${encodeURIComponent(cleanCode)}?key=${FIREBASE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const doc = await res.json();
      const raw = doc?.fields?.payloadJson?.stringValue;
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      console.error('Error getting shared channels:', e);
      return null;
    }
  },
};
