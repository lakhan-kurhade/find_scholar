import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { ApiError, apiFetch } from '../../utils/api';
import { getUser } from '../../utils/session';

type AdminScholarship = {
  _id: string;
  name: string;
  provider: string;
  providerType?: string;
  isActive: boolean;
  lastVerified?: string;
  updatedAt?: string;
};

type ListResponse = { items: AdminScholarship[]; total: number; page: number; pages: number };
type Stats = { total: number; active: number; inactive: number; users: number };

const STATUS_FILTERS: { label: string; value: 'all' | 'active' | 'inactive' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Visible', value: 'active' },
  { label: 'Hidden', value: 'inactive' },
];

const formatDate = (value?: string) => (value ? value.split('T')[0] : '—');

export default function AdminScreen() {
  const router = useRouter();

  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [items, setItems] = useState<AdminScholarship[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadStats = async () => {
    try {
      setStats(await apiFetch<Stats>('/api/admin/stats', { auth: true }));
    } catch {
      // stats are optional
    }
  };

  const load = async (targetPage: number, mode: 'replace' | 'append' = 'replace') => {
    try {
      setError('');
      const query =
        `?search=${encodeURIComponent(search.trim())}&status=${status}&page=${targetPage}&limit=20`;
      const data = await apiFetch<ListResponse>(`/api/admin/scholarships${query}`, { auth: true });

           setItems((current) => (mode === 'append' ? [...current, ...data.items] : data.items));
      setPage(data.page);
      setPages(data.pages);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      if (err instanceof ApiError && err.status === 403) setAuthorized(false);
      setError(err instanceof ApiError ? err.message : 'Failed to load scholarships.');
    }
  };

  // Runs on focus (so the list refreshes after adding/editing) and whenever search/filter change.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      const run = async () => {
        const user = await getUser();
        if (cancelled) return;
        if (user?.role !== 'admin') {
          setAuthorized(false);
          setLoading(false);
          return;
        }
        setAuthorized(true);
        await Promise.all([load(1), loadStats()]);
        if (!cancelled) setLoading(false);
      };

      const timer = setTimeout(run, search ? 350 : 0);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, status])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([load(1), loadStats()]);
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (loadingMore || loading || page >= pages) return;
    setLoadingMore(true);
    await load(page + 1, 'append');
    setLoadingMore(false);
  };

  const toggleActive = async (item: AdminScholarship) => {
    try {
      setBusyId(item._id);
      await apiFetch(`/api/admin/scholarships/${item._id}/active`, {
        method: 'PATCH',
        auth: true,
        body: { isActive: !item.isActive },
      });
      await Promise.all([load(1), loadStats()]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      Alert.alert('Update failed', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = (item: AdminScholarship) => {
    Alert.alert(
      'Delete scholarship',
      `Permanently delete "${item.name}"? This cannot be undone. To just hide it from students, use Hide instead.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setBusyId(item._id);
              await apiFetch(`/api/admin/scholarships/${item._id}`, { method: 'DELETE', auth: true });
              await Promise.all([load(1), loadStats()]);
            } catch (err) {
              if (err instanceof ApiError && err.status === 401) return;
              Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Please try again.');
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  };

  const openForm = (id?: string) => {
    router.push({ pathname: '/admin-form', params: { id: id ?? '' } });
  };

  if (authorized === false) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <Text style={styles.centerIcon}>🔒</Text>
          <Text style={styles.centerTitle}>Admins only</Text>
          <Text style={styles.centerText}>Your account does not have access to this area.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const header = (
    <View>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Admin Panel</Text>
          <Text style={styles.subtitle}>Manage scholarships shown in the app</Text>
        </View>

        <TouchableOpacity style={styles.addButton} activeOpacity={0.85} onPress={() => openForm()}>
          <Text style={styles.addButtonText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      {stats && (
        <View style={styles.statsRow}>
          {[
            { label: 'Total', value: stats.total },
            { label: 'Visible', value: stats.active },
            { label: 'Hidden', value: stats.inactive },
            { label: 'Users', value: stats.users },
          ].map((s) => (
            <View key={s.label} style={styles.statCard}>
              <Text style={styles.statValue}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.searchBox}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name or provider..."
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.chipsRow}>
        {STATUS_FILTERS.map((f) => (
          <TouchableOpacity
            key={f.value}
            style={[styles.chip, status === f.value && styles.chipActive]}
            onPress={() => setStatus(f.value)}
          >
            <Text style={[styles.chipText, status === f.value && styles.chipTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {error !== '' && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => load(1)}>
            <Text style={styles.errorRetry}>Try again</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <FlatList
        data={items}
        keyExtractor={(item) => item._id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4F46E5" colors={['#4F46E5']} />}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator style={styles.loader} size="large" color="#4F46E5" />
          ) : error === '' ? (
            <View style={styles.centered}>
              <Text style={styles.centerIcon}>📭</Text>
              <Text style={styles.centerTitle}>No scholarships found</Text>
              <Text style={styles.centerText}>Try a different search or add a new scholarship.</Text>
            </View>
          ) : null
        }
        ListFooterComponent={loadingMore ? <ActivityIndicator style={styles.loader} color="#4F46E5" /> : null}
        renderItem={({ item }) => (
          <View style={[styles.card, !item.isActive && styles.cardHidden]}>
            <View style={styles.cardTop}>
              <View style={styles.cardInfo}>
                <Text style={styles.cardName} numberOfLines={2}>{item.name}</Text>
                <Text style={styles.cardProvider} numberOfLines={1}>{item.provider}</Text>
                <Text style={styles.cardMeta}>Verified: {formatDate(item.lastVerified)}</Text>
              </View>

              <View style={[styles.pill, item.isActive ? styles.pillOn : styles.pillOff]}>
                <Text style={[styles.pillText, item.isActive ? styles.pillTextOn : styles.pillTextOff]}>
                  {item.isActive ? 'Visible' : 'Hidden'}
                </Text>
              </View>
            </View>

            <View style={styles.actions}>
              {busyId === item._id ? (
                <ActivityIndicator color="#4F46E5" />
              ) : (
                <>
                  <TouchableOpacity style={styles.actionButton} onPress={() => openForm(item._id)}>
                    <Text style={styles.actionText}>Edit</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.actionButton} onPress={() => toggleActive(item)}>
                    <Text style={styles.actionText}>{item.isActive ? 'Hide' : 'Show'}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={[styles.actionButton, styles.deleteButton]} onPress={() => confirmDelete(item)}>
                    <Text style={[styles.actionText, styles.deleteText]}>Delete</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { paddingHorizontal: 20, paddingBottom: 40 },

  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, marginBottom: 18 },
  title: { fontSize: 27, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 4 },
  addButton: { backgroundColor: '#4F46E5', paddingHorizontal: 18, height: 42, borderRadius: 12, justifyContent: 'center' },
  addButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },

  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  statCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 14, paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0' },
  statValue: { fontSize: 20, fontWeight: '800', color: '#4F46E5' },
  statLabel: { fontSize: 11, color: '#64748B', marginTop: 2, fontWeight: '600' },

  searchBox: { flexDirection: 'row', alignItems: 'center', height: 48, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 14, marginBottom: 12 },
  searchInput: { flex: 1, fontSize: 14, color: '#0F172A' },
  clearText: { fontSize: 14, color: '#64748B', fontWeight: '700', paddingLeft: 8 },

  chipsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  chipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },

  errorBox: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 14, marginBottom: 14 },
  errorText: { fontSize: 13, color: '#B91C1C' },
  errorRetry: { fontSize: 13, fontWeight: '700', color: '#B91C1C', marginTop: 8 },

  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 15, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  cardHidden: { opacity: 0.75, backgroundColor: '#F1F5F9' },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  cardInfo: { flex: 1, paddingRight: 10 },
  cardName: { fontSize: 14, fontWeight: '700', lineHeight: 19, color: '#0F172A' },
  cardProvider: { fontSize: 12, color: '#64748B', marginTop: 3 },
  cardMeta: { fontSize: 11, color: '#94A3B8', marginTop: 5 },

  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  pillOn: { backgroundColor: '#DCFCE7' },
  pillOff: { backgroundColor: '#E2E8F0' },
  pillText: { fontSize: 11, fontWeight: '700' },
  pillTextOn: { color: '#166534' },
  pillTextOff: { color: '#475569' },

  actions: { flexDirection: 'row', gap: 8, marginTop: 14, minHeight: 36 },
  actionButton: { flex: 1, height: 36, borderRadius: 10, backgroundColor: '#EEF2FF', justifyContent: 'center', alignItems: 'center' },
  actionText: { fontSize: 13, fontWeight: '700', color: '#4F46E5' },
  deleteButton: { backgroundColor: '#FEF2F2' },
  deleteText: { color: '#DC2626' },

  loader: { marginVertical: 30 },
  centered: { alignItems: 'center', paddingTop: 70, paddingHorizontal: 30 },
  centerIcon: { fontSize: 38, marginBottom: 12 },
  centerTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  centerText: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 6, lineHeight: 19 },
});
