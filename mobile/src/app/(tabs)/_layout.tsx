import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { IconName } from '@/components/ui';
import { font, useTheme, useWide } from '@/lib/theme';

const tabs: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Overview', icon: 'pie-chart' },
  { name: 'transactions', title: 'Activity', icon: 'swap-vertical' },
  { name: 'budgets', title: 'Budgets', icon: 'speedometer' },
  { name: 'accounts', title: 'Accounts', icon: 'wallet' },
];

export default function TabsLayout() {
  const t = useTheme();
  const wide = useWide();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.muted,
        // A sidebar on desktop windows, the usual bar at the bottom on phones
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarLabelPosition: wide ? 'beside-icon' : 'below-icon',
        tabBarActiveBackgroundColor: wide ? t.accentSoft : undefined,
        tabBarStyle: wide
          ? { backgroundColor: t.card, borderRightColor: t.border, width: 216, minWidth: 216, paddingTop: 20, paddingHorizontal: 4 }
          : { backgroundColor: t.card, borderTopColor: t.border, height: 68 + insets.bottom, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: wide ? 15 : 11 },
      }}>
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={(focused ? tab.icon : `${tab.icon}-outline`) as IconName} size={size} color={color as string} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
