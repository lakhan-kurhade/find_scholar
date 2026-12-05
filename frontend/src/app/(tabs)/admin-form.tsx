import type React from 'react';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ApiError, apiFetch } from '../../utils/api';
import { getUser } from '../../utils/session';
import {
  EDUCATION_LEVELS,
  PROVIDER_TYPES,
  SCHOLARSHIP_CATEGORIES,
  SCHOLARSHIP_GENDERS,
  titleCase,
} from '../../constants/options';

type FormState = {
  name: string;
  provider: string;
  providerType: string;
  description: string;
  educationLevels: string[];
  fieldsOfStudy: string;
  categories: string[];
  genders: string[];
  maxIncome: string;
  incomeCriteria: string;
  academicCriteria: string;
  location: string;
  eligibility: string;
  benefits: string;
  documentsRequired: string;
  restrictions: string;
  officialLink: string;
  isActive: boolean;
  markVerified: boolean;
  lastVerified: string;
};

const emptyForm: FormState = {
  name: '',
  provider: '',
  providerType: 'government',
  description: '',
  educationLevels: [],
  fieldsOfStudy: '',
  categories: ['open'],
  genders: [],
  maxIncome: '',
  incomeCriteria: '',
  academicCriteria: '',
  location: 'India',
  eligibility: '',
  benefits: '',
  documentsRequired: '',
  restrictions: '',
  officialLink: '',
  isActive: true,
  markVerified: true,
  lastVerified: '',
};

const lines = (v?: string[]) => (Array.isArray(v) ? v.join('\n') : '');
const commas = (v?: string[]) => (Array.isArray(v) ? v.join(', ') : '');

export default function AdminFormScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = !!id;

  const [form, setForm] = useState<FormState>(emptyForm);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const toggleIn = (key: 'educationLevels' | 'categories' | 'genders', value: string) =>
    setForm((current) => ({
      ...current,
      [key]: current[key].includes(value)
        ? current[key].filter((v) => v !== value)
        : [...current[key], value],
    }));

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/admin');
  };

  // Reset the form whenever we switch between "add" and "edit"
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      const user = await getUser();
      if (cancelled) return;
      if (user?.role !== 'admin') {
        setAuthorized(false);
        setLoading(false);
        return;
      }
      setAuthorized(true);

      if (!id) {
        setForm(emptyForm);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError('');
        const s = await apiFetch<any>(`/api/admin/scholarships/${id}`, { auth: true });
        if (cancelled) return;

        setForm({
          name: s.name || '',
          provider: s.provider || '',
          providerType: s.providerType || 'other',
          description: s.description || '',
          educationLevels: s.educationLevels || [],
          fieldsOfStudy: commas(s.fieldsOfStudy),
          categories: s.categories || [],
          genders: s.genders || [],
          maxIncome: s.maxIncome == null ? '' : String(s.maxIncome),
          incomeCriteria: s.incomeCriteria || '',
          academicCriteria: s.academicCriteria || '',
          location: commas(s.location),
          eligibility: lines(s.eligibility),
          benefits: lines(s.benefits),
          documentsRequired: lines(s.documentsRequired),
          restrictions: lines(s.restrictions),
          officialLink: s.officialLink || '',
          isActive: s.isActive !== false,
          markVerified: false,
          lastVerified: s.lastVerified ? String(s.lastVerified).split('T')[0] : '',
        });
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return;
        setError(err instanceof ApiError ? err.message : 'Failed to load scholarship.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    init();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const save = async () => {
    if (!form.name.trim() || !form.provider.trim()) {
      Alert.alert('Missing information', 'Name and provider are required.');
      return;
    }
    if (form.educationLevels.length === 0) {
      Alert.alert('Missing information', 'Select at least one education level.');
      return;
    }
    if (form.categories.length === 0) {
      Alert.alert('Missing information', 'Select at least one category (choose "Open" if anyone can apply).');
      return;
    }

    try {
      setSaving(true);

      const body = {
        ...form,
        maxIncome: form.maxIncome.trim() === '' ? null : form.maxIncome.trim(),
      };

      const data = await apiFetch<{ message: string }>(
        editing ? `/api/admin/scholarships/${id}` : '/api/admin/scholarships',
        { method: editing ? 'PUT' : 'POST', auth: true, body }
      );

      Alert.alert(editing ? 'Updated' : 'Added', data.message, [{ text: 'OK', onPress: goBack }]);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      Alert.alert('Could not save', err instanceof ApiError ? err.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      'Delete scholarship',
      `Permanently delete "${form.name}"? This cannot be undone. To just hide it from students, turn off "Visible to students" instead.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setSaving(true);
              await apiFetch(`/api/admin/scholarships/${id}`, { method: 'DELETE', auth: true });
              goBack();
            } catch (err) {
              if (err instanceof ApiError && err.status === 401) return;
              Alert.alert('Delete failed', err instanceof ApiError ? err.message : 'Please try again.');
            } finally {
              setSaving(false);
            }
          },
        },
      ]
    );
  };

  if (authorized === false) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <Text style={styles.centerTitle}>Admins only</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity onPress={goBack} hitSlop={{ top: 10, bottom: 10, left: 10, right: 20 }}>
            <Text style={styles.back}>← Back</Text>
          </TouchableOpacity>

          <Text style={styles.title}>{editing ? 'Edit scholarship' : 'Add scholarship'}</Text>

          {error !== '' && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* BASICS */}
          <Text style={styles.section}>Basics</Text>

          <Label text="Name *" />
          <Input value={form.name} onChangeText={(v) => set('name', v)} placeholder="Scholarship name" />

          <Label text="Provider *" />
          <Input value={form.provider} onChangeText={(v) => set('provider', v)} placeholder="Organisation or department" />

          <Label text="Provider type" />
          <View style={styles.chips}>
            {PROVIDER_TYPES.map((t) => (
              <Chip key={t} label={titleCase(t)} active={form.providerType === t} onPress={() => set('providerType', t)} />
            ))}
          </View>

          <Label text="Description" />
          <Input value={form.description} onChangeText={(v) => set('description', v)} placeholder="Short description" multiline />

          {/* WHO CAN APPLY */}
          <Text style={styles.section}>Who can apply</Text>
          <Text style={styles.help}>These rules decide which students see this scholarship in their recommendations.</Text>

          <Label text="Education levels *" />
          <View style={styles.chips}>
            {EDUCATION_LEVELS.map((l) => (
              <Chip key={l} label={l} active={form.educationLevels.includes(l)} onPress={() => toggleIn('educationLevels', l)} />
            ))}
          </View>

          <Label text="Categories *" />
          <View style={styles.chips}>
            {SCHOLARSHIP_CATEGORIES.map((c) => (
              <Chip key={c} label={c.toUpperCase()} active={form.categories.includes(c)} onPress={() => toggleIn('categories', c)} />
            ))}
          </View>
          <Text style={styles.help}>"OPEN" means students of every category can apply.</Text>

          <Label text="Gender restriction" />
          <View style={styles.chips}>
            {SCHOLARSHIP_GENDERS.map((g) => (
              <Chip key={g} label={titleCase(g)} active={form.genders.includes(g)} onPress={() => toggleIn('genders', g)} />
            ))}
          </View>
          <Text style={styles.help}>Leave both unselected if anyone can apply. Select only "Female" for girls-only schemes.</Text>

          <Label text="Fields of study" />
          <Input
            value={form.fieldsOfStudy}
            onChangeText={(v) => set('fieldsOfStudy', v)}
            placeholder="Engineering, Medical, Law  (or: All eligible fields)"
            multiline
          />

          <Label text="Locations" />
          <Input value={form.location} onChangeText={(v) => set('location', v)} placeholder="India  or  Maharashtra, India" />
          <Text style={styles.help}>A state name limits the scheme to that state. "India" alone means all of India.</Text>

          <Label text="Maximum family income (₹ per year)" />
          <Input value={form.maxIncome} onChangeText={(v) => set('maxIncome', v.replace(/[^0-9]/g, ''))} placeholder="e.g. 250000  (empty = no limit)" keyboardType="number-pad" />

          {/* DETAILS */}
          <Text style={styles.section}>Details shown to students</Text>

          <Label text="Income criteria (text)" />
          <Input value={form.incomeCriteria} onChangeText={(v) => set('incomeCriteria', v)} placeholder="e.g. Up to ₹2.5 lakh" />

          <Label text="Academic criteria" />
          <Input value={form.academicCriteria} onChangeText={(v) => set('academicCriteria', v)} placeholder="e.g. 60% in previous exam" />

          <Label text="Eligibility (one per line)" />
          <Input value={form.eligibility} onChangeText={(v) => set('eligibility', v)} multiline />

          <Label text="Benefits (one per line)" />
          <Input value={form.benefits} onChangeText={(v) => set('benefits', v)} multiline />

          <Label text="Documents required (one per line)" />
          <Input value={form.documentsRequired} onChangeText={(v) => set('documentsRequired', v)} multiline />

          <Label text="Restrictions (one per line)" />
          <Input value={form.restrictions} onChangeText={(v) => set('restrictions', v)} multiline />

          <Label text="Official website" />
          <Input value={form.officialLink} onChangeText={(v) => set('officialLink', v)} placeholder="https://..." autoCapitalize="none" keyboardType="url" />

          {/* PUBLISHING */}
          <Text style={styles.section}>Publishing</Text>

          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.switchTitle}>Visible to students</Text>
              <Text style={styles.help}>Turn off to hide it without deleting.</Text>
            </View>
            <Switch value={form.isActive} onValueChange={(v) => set('isActive', v)} trackColor={{ true: '#4F46E5' }} />
          </View>

          <View style={styles.switchRow}>
            <View style={styles.switchText}>
              <Text style={styles.switchTitle}>Mark as verified today</Text>
              <Text style={styles.help}>
                {form.lastVerified ? `Last verified: ${form.lastVerified}` : 'Not verified yet'}
              </Text>
            </View>
            <Switch value={form.markVerified} onValueChange={(v) => set('markVerified', v)} trackColor={{ true: '#4F46E5' }} />
          </View>

          <TouchableOpacity style={[styles.saveButton, saving && styles.disabled]} onPress={save} disabled={saving} activeOpacity={0.85}>
            {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.saveText}>{editing ? 'Save changes' : 'Add scholarship'}</Text>}
          </TouchableOpacity>

          {editing && (
            <TouchableOpacity style={styles.deleteButton} onPress={confirmDelete} disabled={saving}>
              <Text style={styles.deleteText}>Delete scholarship</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/* ---------- small building blocks ---------- */

const Label = ({ text }: { text: string }) => <Text style={styles.label}>{text}</Text>;

function Input(props: React.ComponentProps<typeof TextInput>) {
  return (
    <TextInput
      placeholderTextColor="#94A3B8"
      {...props}
      style={[styles.input, props.multiline && styles.inputMulti]}
      textAlignVertical={props.multiline ? 'top' : 'center'}
    />
  );
}

const Chip = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
  <TouchableOpacity style={[styles.chip, active && styles.chipActive]} onPress={onPress} activeOpacity={0.8}>
    <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { paddingHorizontal: 20, paddingBottom: 50 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  centerTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },

  back: { fontSize: 14, fontWeight: '700', color: '#4F46E5', paddingTop: 10 },
  title: { fontSize: 26, fontWeight: '800', color: '#0F172A', marginTop: 10, marginBottom: 6 },
  section: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginTop: 26, marginBottom: 6 },
  help: { fontSize: 12, color: '#94A3B8', lineHeight: 17, marginTop: 4 },

  label: { fontSize: 13, fontWeight: '700', color: '#334155', marginTop: 14, marginBottom: 7 },
  input: { minHeight: 48, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, paddingHorizontal: 14, fontSize: 14, color: '#0F172A', backgroundColor: '#FFFFFF' },
  inputMulti: { minHeight: 90, paddingTop: 12, paddingBottom: 12 },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CBD5E1' },
  chipActive: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },

  switchRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, marginTop: 10 },
  switchText: { flex: 1, paddingRight: 12 },
  switchTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A' },

  errorBox: { backgroundColor: '#FEF2F2', borderRadius: 12, padding: 14, marginTop: 10 },
  errorText: { fontSize: 13, color: '#B91C1C' },

  saveButton: { height: 54, borderRadius: 14, backgroundColor: '#4F46E5', justifyContent: 'center', alignItems: 'center', marginTop: 28 },
  saveText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.7 },
  deleteButton: { height: 50, borderRadius: 14, backgroundColor: '#FEF2F2', justifyContent: 'center', alignItems: 'center', marginTop: 12 },
  deleteText: { color: '#DC2626', fontSize: 15, fontWeight: '700' },
});
