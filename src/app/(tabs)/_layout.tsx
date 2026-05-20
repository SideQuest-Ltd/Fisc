import { Tabs } from 'expo-router';
import { Colors } from '../../constants/colors';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.secondary,
        tabBarInactiveTintColor: Colors.muted,
        tabBarStyle: {
          backgroundColor: Colors.card,
          borderTopColor: Colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontFamily: 'Geist',
          fontSize: 12,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => (
            // Using emoji as icon — lightweight, no extra deps
            <DashboardIcon color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

// Simple home icon component using Text
function DashboardIcon({ color }: { color: string }) {
  // We use a Unicode house character since no icon library is installed
  const { Text } = require('react-native');
  return <Text style={{ fontSize: 20, color }}>🏠</Text>;
}
