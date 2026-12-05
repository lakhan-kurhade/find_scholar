import { Ionicons } from '@expo/vector-icons';
import { Tabs, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getUser } from '../../utils/session';

type IconName = keyof typeof Ionicons.glyphMap;

const tabIcon =
  (active: IconName, inactive: IconName) =>
  ({ focused, color }: { focused: boolean; color: ColorValue }) => (
    <Ionicons
      name={focused ? active : inactive}
      size={22}
      color={color as string}
    />
  );

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);
  const pathname = usePathname();
  const [isAdmin, setIsAdmin] = useState(false);

  // Re-check the saved role whenever the screen changes (covers login/logout switches).
  useEffect(() => {
    let cancelled = false;
    getUser().then((user) => {
      if (!cancelled) setIsAdmin(user?.role === 'admin');
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#4F46E5',
        tabBarInactiveTintColor: '#94A3B8',
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
        tabBarStyle: {
          height: 56 + bottomPadding,
          paddingTop: 8,
          paddingBottom: bottomPadding,
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2E8F0',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: tabIcon('home', 'home-outline') }}
      />

      <Tabs.Screen
        name="search"
        options={{ title: 'Search', tabBarIcon: tabIcon('search', 'search-outline') }}
      />

      <Tabs.Screen
        name="saved"
        options={{ title: 'Saved', tabBarIcon: tabIcon('heart', 'heart-outline') }}
      />

      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon('person', 'person-outline') }}
      />

      {/* Only admins get this tab */}
      <Tabs.Screen
        name="admin"
        options={{
          title: 'Admin',
          tabBarIcon: tabIcon('shield-checkmark', 'shield-checkmark-outline'),
          href: isAdmin ? undefined : null,
        }}
      />

      {/* Hidden screens (opened from other screens, no tab button) */}
      <Tabs.Screen name="admin-form" options={{ href: null }} />
      <Tabs.Screen name="scholarship-details" options={{ href: null }} />
    </Tabs>
  );
}