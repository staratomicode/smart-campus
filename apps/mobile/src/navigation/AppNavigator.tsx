import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { ArenaScreen } from '../screens/arena/ArenaScreen';
import { BattleQuizScreen } from '../screens/arena/BattleQuizScreen';
import { CreateQuizScreen } from '../screens/arena/CreateQuizScreen';
import { QuizAnalyticsScreen } from '../screens/arena/QuizAnalyticsScreen';
import { QuizHostDashboardScreen } from '../screens/arena/QuizHostDashboardScreen';
import { QuizLobbyScreen } from '../screens/arena/QuizLobbyScreen';
import { QuizPlayScreen } from '../screens/arena/QuizPlayScreen';
import { AttendanceLecturerScreen } from '../screens/attendance/AttendanceLecturerScreen';
import { AttendanceStudentScreen } from '../screens/attendance/AttendanceStudentScreen';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { OnboardingScreen } from '../screens/auth/OnboardingScreen';
import { CallRoomScreen } from '../screens/chat/CallRoomScreen';
import { ChatListScreen } from '../screens/chat/ChatListScreen';
import { ChatRoomScreen } from '../screens/chat/ChatRoomScreen';
import { CourseDetailScreen } from '../screens/courses/CourseDetailScreen';
import { CoursesScreen } from '../screens/courses/CoursesScreen';
import { HomeScreen } from '../screens/home/HomeScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { COLORS, SHADOWS } from '../theme';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function getTabIconName(routeName: string, focused: boolean): keyof typeof Ionicons.glyphMap {
  if (routeName === 'Beranda') return focused ? 'home' : 'home-outline';
  if (routeName === 'Kelas') return focused ? 'document-text' : 'document-text-outline';
  if (routeName === 'Arena') return focused ? 'trophy' : 'trophy-outline';
  if (routeName === 'Obrolan') return focused ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline';
  return focused ? 'person' : 'person-outline';
}

function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[
        navStyles.floatingWrap,
        { bottom: Math.max(insets.bottom, 14) },
      ]}
    >
      <View style={navStyles.floatingBar}>
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const { options } = descriptors[route.key];

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? route.name}
              activeOpacity={0.78}
              onPress={onPress}
              onLongPress={onLongPress}
              style={navStyles.tabItem}
            >
              <View style={[navStyles.iconPill, isFocused && navStyles.iconPillActive]}>
                <Ionicons
                  name={getTabIconName(route.name, isFocused)}
                  size={20}
                  color={isFocused ? COLORS.primary : COLORS.textMuted}
                />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen name="Beranda" component={HomeScreen} />
      <Tab.Screen name="Kelas" component={CoursesScreen} />
      <Tab.Screen name="Arena" component={ArenaScreen} />
      <Tab.Screen name="Obrolan" component={ChatListScreen} />
      <Tab.Screen name="Profil" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const navStyles = StyleSheet.create({
  floatingWrap: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
  },
  floatingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 336,
    height: 60,
    paddingHorizontal: 10,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(229, 234, 244, 0.95)',
    ...SHADOWS.floating,
  },
  tabItem: {
    flex: 1,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPill: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: COLORS.primarySoft,
  },
});

const ONBOARDED_KEY = '@smartcampus_onboarded';

export function AppNavigator() {
  const { user, isLoading } = useAuth();
  const [hasOnboarded, setHasOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDED_KEY)
      .then((val) => setHasOnboarded(val === 'true'))
      .catch(() => setHasOnboarded(true));
  }, []);

  async function completeOnboarding() {
    setHasOnboarded(true);
    await AsyncStorage.setItem(ONBOARDED_KEY, 'true').catch(() => undefined);
  }

  if (isLoading || hasOnboarded === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.canvas }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!user ? (
          !hasOnboarded ? (
            <Stack.Screen name="Onboarding">
              {() => <OnboardingScreen onComplete={completeOnboarding} />}
            </Stack.Screen>
          ) : (
            <Stack.Screen name="Login" component={LoginScreen} />
          )
        ) : (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="CourseDetail" component={CourseDetailScreen} />
            <Stack.Screen name="AttendanceStudent" component={AttendanceStudentScreen} />
            <Stack.Screen name="AttendanceLecturer" component={AttendanceLecturerScreen} />
            <Stack.Screen name="QuizPlay" component={QuizPlayScreen} />
            <Stack.Screen name="QuizLobby" component={QuizLobbyScreen} />
            <Stack.Screen name="QuizHostDashboard" component={QuizHostDashboardScreen} />
            <Stack.Screen name="QuizAnalytics" component={QuizAnalyticsScreen} />
            <Stack.Screen name="BattleQuiz" component={BattleQuizScreen} />
            <Stack.Screen name="CreateQuiz" component={CreateQuizScreen} />
            <Stack.Screen name="ChatRoom" component={ChatRoomScreen} />
            <Stack.Screen name="CallRoom" component={CallRoomScreen} />
            <Stack.Screen name="OnboardingPreview">
              {({ navigation }) => <OnboardingScreen onComplete={() => navigation.goBack()} />}
            </Stack.Screen>
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
