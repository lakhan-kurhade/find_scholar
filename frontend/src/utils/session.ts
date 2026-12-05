import AsyncStorage from '@react-native-async-storage/async-storage';

// Same keys that login.tsx already uses.
const TOKEN_KEY = '@find_scholar_token';
const USER_KEY = '@find_scholar_user';
const PROFILE_KEY = '@find_scholar_profile';

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role?: 'user' | 'admin';
  [key: string]: any;
};

export async function saveSession(token: string, user: SessionUser) {
  await AsyncStorage.setItem(TOKEN_KEY, token);
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function getToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function getUser(): Promise<SessionUser | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}

export async function saveUser(user: SessionUser) {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function clearSession() {
  try {
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY, PROFILE_KEY]);
  } catch {
    // nothing to clear
  }
}