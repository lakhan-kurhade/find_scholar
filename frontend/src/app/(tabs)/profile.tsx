import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Picker } from '@react-native-picker/picker';
const PROFILE_KEY = '@find_scholar_profile';
const API_URL = 'https://find-scholar.onrender.com/api/auth/profile';
type Profile = {
  educationLevel: string;
  course: string;
  fieldOfStudy: string;
  state: string;
  category: string;
  gender: string;
  familyIncome: string;
};
const defaultProfile: Profile = {
  educationLevel: '',
  course: '',
  fieldOfStudy: '',
  state: '',
  category: '',
  gender: '',
  familyIncome: '',
};
const educationLevels = [
  '10th',
  '12th',
  'UG',
  'PG',
  'PhD',
];
const courses = [
  'B.E.',
  'B.Tech',
  'B.Sc',
  'BCA',
  'BBA',
  'B.Com',
  'B.A.',
  'MBBS',
  'LLB',
  'M.E.',
  'M.Tech',
  'M.Sc',
  'MCA',
  'MBA',
  'M.Com',
  'M.A.',
  'Other',
];
const fieldsOfStudy = [
  'Engineering',
  'Computer Science',
  'Information Technology',
  'Science',
  'Commerce',
  'Arts',
  'Management',
  'Medicine',
  'Law',
  'Agriculture',
  'Pharmacy',
  'Architecture',
  'Other',
];
const states = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Delhi',
  'Jammu & Kashmir',
  'Ladakh',
  'Other',
];
const categories = [
  'General',
  'OBC',
  'SC',
  'ST',
  'EWS',
];
const genders = [
  'Male',
  'Female',
  'Prefer not to say',
];
const incomeRanges = [
  'Below ₹1 Lakh',
  '₹1 - ₹2.5 Lakh',
  '₹2.5 - ₹5 Lakh',
  '₹5 - ₹8 Lakh',
  '₹8 - ₹10 Lakh',
  'Above ₹10 Lakh',
];
const REQUIRED_FIELDS: (keyof Profile)[] = [
  'educationLevel',
  'course',
  'fieldOfStudy',
  'state',
  'category',
  'gender',
  'familyIncome',
];

export default function ProfileScreen() {
  const router = useRouter();

  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [userName, setUserName] = useState('Student');
  const [userEmail, setUserEmail] = useState('');
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadProfile = async () => {
    try {
      const storedUser = await AsyncStorage.getItem('@find_scholar_user');

      if (storedUser) {
        const user = JSON.parse(storedUser);
        setUserName(user.name || 'Student');
        setUserEmail(user.email || '');
      }

      const stored = await AsyncStorage.getItem(PROFILE_KEY);

      if (stored) {
        setProfile({ ...defaultProfile, ...JSON.parse(stored) });
      }
    } catch (error) {
      console.error('Failed to load profile:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [])
  );

  const updateField = (field: keyof Profile, value: string) => {
    setProfile((current) => ({ ...current, [field]: value }));
  };

  const completedCount = REQUIRED_FIELDS.filter(
    (field) => (profile[field] || '').trim() !== ''
  ).length;
  const completion = Math.round(
    (completedCount / REQUIRED_FIELDS.length) * 100
  );

  const saveProfile = async () => {
    try {
      const token = await AsyncStorage.getItem('@find_scholar_token');

      if (!token) {
        Alert.alert('Authentication Error', 'Please login again.');
        return;
      }

      const storedUser = await AsyncStorage.getItem('@find_scholar_user');
      const user = storedUser ? JSON.parse(storedUser) : null;
      const gender = profile.gender || user?.gender;

      if (!gender) {
        Alert.alert(
          'Profile Error',
          'Gender information is missing. Please select your gender.'
        );
        return;
      }

      if (
        !profile.educationLevel ||
        !profile.course ||
        !profile.fieldOfStudy ||
        !profile.state ||
        !profile.category ||
        !profile.familyIncome
      ) {
        Alert.alert(
          'Incomplete Profile',
          'Please select all required profile fields.'
        );
        return;
      }

      setSaving(true);

      const response = await fetch(API_URL, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: user?.name || userName,
          educationLevel: profile.educationLevel,
          course: profile.course,
          fieldOfStudy: profile.fieldOfStudy,
          state: profile.state,
          category: profile.category,
          gender,
          annualIncome: profile.familyIncome,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        Alert.alert('Update Failed', data.message || 'Unable to update profile.');
        return;
      }

      await AsyncStorage.setItem('@find_scholar_user', JSON.stringify(data.user));

      await AsyncStorage.setItem(
        PROFILE_KEY,
        JSON.stringify({
          educationLevel: data.user.educationLevel,
          course: data.user.course,
          fieldOfStudy: data.user.fieldOfStudy,
          state: data.user.state,
          category: data.user.category,
          gender: data.user.gender,
          familyIncome: data.user.annualIncome,
        })
      );

      setUserName(data.user.name || 'Student');
      setEditing(false);

      Alert.alert('Profile Saved', 'Your profile has been updated successfully.');
    } catch (error) {
      console.error('Profile update error:', error);

      Alert.alert(
        'Connection Error',
        'Unable to reach the server. Please check your internet connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const displayValue = (value: string) => (value || '').trim() || 'Not specified';

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.multiRemove([
            '@find_scholar_token',
            '@find_scholar_user',
            '@find_scholar_profile',
          ]);
          router.replace('/login');
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      </SafeAreaView>
    );
  }

  const initial = userName.trim().charAt(0).toUpperCase() || '👤';

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.container}
      >
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>My Profile</Text>
            <Text style={styles.subtitle}>Your scholarship preferences</Text>
          </View>
        </View>

        {/* PROFILE CARD */}
        <View style={styles.profileCard}>
          <View style={styles.largeProfileCircle}>
            <Text style={styles.avatarInitial}>{initial}</Text>
          </View>

          <Text style={styles.studentName}>{userName}</Text>

          {userEmail !== '' && (
            <Text style={styles.emailText}>{userEmail}</Text>
          )}

          {/* Completion */}
          <View style={styles.progressWrap}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressLabel}>Profile completion</Text>
              <Text style={styles.progressValue}>{completion}%</Text>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${completion}%` },
                  completion === 100 && styles.progressFillDone,
                ]}
              />
            </View>

            {completion < 100 && (
              <Text style={styles.progressHint}>
                Complete your profile to get better scholarship matches.
              </Text>
            )}
          </View>

          {!editing ? (
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => setEditing(true)}
            >
              <Text style={styles.editButtonText}>Edit Profile</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.buttonDisabled]}
              onPress={saveProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveButtonText}>Save Profile</Text>
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* EDUCATION */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Education</Text>

          {editing ? (
            <>
              <DropdownField
                label="Education Level"
                value={profile.educationLevel}
                options={educationLevels}
                placeholder="Select education level"
                onChange={(v) => updateField('educationLevel', v)}
              />
              <DropdownField
                label="Course"
                value={profile.course}
                options={courses}
                placeholder="Select course"
                onChange={(v) => updateField('course', v)}
              />
              <DropdownField
                label="Field of Study"
                value={profile.fieldOfStudy}
                options={fieldsOfStudy}
                placeholder="Select field of study"
                onChange={(v) => updateField('fieldOfStudy', v)}
              />
            </>
          ) : (
            <>
              <InfoRow label="Education Level" value={displayValue(profile.educationLevel)} />
              <InfoRow label="Course" value={displayValue(profile.course)} />
              <InfoRow label="Field of Study" value={displayValue(profile.fieldOfStudy)} />
            </>
          )}
        </View>

        {/* ELIGIBILITY */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Eligibility</Text>

          {editing ? (
            <>
              <DropdownField
                label="State"
                value={profile.state}
                options={states}
                placeholder="Select your state"
                onChange={(v) => updateField('state', v)}
              />
              <DropdownField
                label="Category"
                value={profile.category}
                options={categories}
                placeholder="Select category"
                onChange={(v) => updateField('category', v)}
              />
              <DropdownField
                label="Gender"
                value={profile.gender}
                options={genders}
                placeholder="Select gender"
                onChange={(v) => updateField('gender', v)}
              />
              <DropdownField
                label="Family Income"
                value={profile.familyIncome}
                options={incomeRanges}
                placeholder="Select annual family income"
                onChange={(v) => updateField('familyIncome', v)}
              />
            </>
          ) : (
            <>
              <InfoRow label="State" value={displayValue(profile.state)} />
              <InfoRow label="Category" value={displayValue(profile.category)} />
              <InfoRow label="Gender" value={displayValue(profile.gender)} />
              <InfoRow label="Family Income" value={displayValue(profile.familyIncome)} />
            </>
          )}
        </View>

      

        {/* SAVED */}
        {!editing && (
          <TouchableOpacity
            style={styles.savedCard}
            activeOpacity={0.8}
            onPress={() => router.push('/saved')}
          >
            <View style={styles.savedIconContainer}>
              <Text style={styles.savedIcon}>♥</Text>
            </View>
            <View style={styles.savedInfo}>
              <Text style={styles.savedTitle}>Saved Scholarships</Text>
              <Text style={styles.savedSubtitle}>View scholarships you've saved</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </TouchableOpacity>
        )}

        {/* CANCEL */}
        {editing && (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => {
              setEditing(false);
              loadProfile();
            }}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        )}

        {/* LOGOUT */}
        {!editing && (
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.footer}>
          Your profile details are saved to your account and cached on this device.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

/* -------------------------------------------------
   DROPDOWN FIELD
------------------------------------------------- */

function DropdownField({
  label,
  value,
  options,
  placeholder,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  placeholder: string;
  onChange: (value: string) => void;
}) {
  // If a stored value isn't in the list (older data), keep it visible instead of silently showing the placeholder
  const items = value && !options.includes(value) ? [value, ...options] : options;

  return (
    <View style={styles.inputContainer}>
      <Text style={styles.inputLabel}>{label}</Text>

      <View style={styles.pickerContainer}>
        <Picker
          selectedValue={value}
          onValueChange={(itemValue) => onChange(itemValue)}
          style={styles.picker}
        >
          <Picker.Item label={placeholder} value="" color="#94A3B8" />

          {items.map((option) => (
            <Picker.Item key={option} label={option} value={option} />
          ))}
        </Picker>
      </View>
    </View>
  );
}

/* -------------------------------------------------
   INFO ROW
------------------------------------------------- */

function InfoRow({ label, value }: { label: string; value: string }) {
  const empty = value === 'Not specified';

  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={[styles.infoValue, empty && styles.infoValueEmpty]}>
        {value}
      </Text>
    </View>
  );
}

/* -------------------------------------------------
   STYLES
------------------------------------------------- */

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    marginBottom: 22,
  },
  title: {
    fontSize: 27,
    fontWeight: '800',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
  },
  profileCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E0E7FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileIcon: {
    fontSize: 20,
  },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 18,
  },
  largeProfileCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  largeProfileIcon: {
    fontSize: 38,
  },
  studentName: {
    fontSize: 21,
    fontWeight: '800',
    color: '#0F172A',
  },
  profileDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 7,
    maxWidth: 300,
  },
  editButton: {
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 10,
    marginTop: 16,
  },
  editButtonText: {
    color: '#4F46E5',
    fontSize: 13,
    fontWeight: '800',
  },
  saveButton: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 10,
    marginTop: 16,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  section: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
    marginBottom: 14,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  infoLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    maxWidth: '55%',
    textAlign: 'right',
  },
  inputContainer: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  pickerContainer: {
    height: 50,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 11,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  picker: {
    height: 50,
    width: '100%',
    color: '#0F172A',
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  preferenceIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  preferenceInfo: {
    flex: 1,
  },
  preferenceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  preferenceValue: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  savedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 17,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  savedIconContainer: {
    width: 45,
    height: 45,
    borderRadius: 13,
    backgroundColor: '#FEF2F2',
    justifyContent: 'center',
    alignItems: 'center',
  },
  savedIcon: {
    fontSize: 20,
    color: '#EF4444',
  },
  savedInfo: {
    flex: 1,
    marginLeft: 12,
  },
  savedTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  savedSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  arrow: {
    fontSize: 28,
    color: '#94A3B8',
    marginLeft: 8,
  },
  cancelButton: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  logoutButton: {
    height: 50,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#DC2626',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  logoutText: {
    color: '#DC2626',
    fontSize: 15,
    fontWeight: '700',
  },
  footer: {
    fontSize: 11,
    lineHeight: 17,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 20,
  },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontSize: 34,
    fontWeight: '800',
    color: '#4F46E5',
  },
  emailText: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 3,
  },
  progressWrap: {
    alignSelf: 'stretch',
    marginTop: 18,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  progressValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4F46E5',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#4F46E5',
  },
  progressFillDone: {
    backgroundColor: '#16A34A',
  },
  progressHint: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 7,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitleInline: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  soonPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  soonPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
  },
  infoValueEmpty: {
    color: '#94A3B8',
    fontWeight: '500',
  },
});
