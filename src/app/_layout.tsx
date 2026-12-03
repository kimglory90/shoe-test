import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider } from '../store/StoreProvider';
import { colors } from '../components/ui';

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.bg },
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="index" options={{ title: '내 러닝화' }} />
        <Stack.Screen name="shoe/[id]" options={{ title: '' }} />
        <Stack.Screen name="shoe/edit" options={{ title: '러닝화', presentation: 'modal' }} />
        <Stack.Screen name="runs" options={{ title: '러닝 기록' }} />
        <Stack.Screen name="settings" options={{ title: '설정' }} />
      </Stack>
    </StoreProvider>
  );
}
