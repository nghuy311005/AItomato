import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../config/constants';
import { useAuth } from '../context/AuthContext';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { PlotDetailScreen } from '../screens/garden/PlotDetailScreen';
import { DiseaseDetailScreen } from '../screens/home/DiseaseDetailScreen';
import { ScanResultScreen } from '../screens/scan/ScanResultScreen';
import { AuthStackParamList, RootStackParamList } from '../types';
import { BottomTabNavigator } from './BottomTabNavigator';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();

export const AppNavigator: React.FC = () => {
  const { user, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.splashText}>Đang khởi động TomatoCare AI...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      {user ? (
        <RootStack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: COLORS.primary },
            headerTintColor: COLORS.white,
            headerTitleStyle: { fontWeight: '700', fontSize: 17 },
            contentStyle: { backgroundColor: COLORS.background },
          }}
        >
          <RootStack.Screen
            name="MainTabs"
            component={BottomTabNavigator}
            options={{ headerShown: false }}
          />
          <RootStack.Screen
            name="DiseaseDetail"
            component={DiseaseDetailScreen}
            options={{ title: 'Phác đồ VietGAP' }}
          />
          <RootStack.Screen
            name="ScanResult"
            component={ScanResultScreen}
            options={{ title: 'Kết quả chẩn đoán AI' }}
          />
          <RootStack.Screen
            name="PlotDetail"
            component={PlotDetailScreen}
            options={{ title: 'Chi tiết luống cây' }}
          />
        </RootStack.Navigator>
      ) : (
        <AuthStack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: COLORS.background },
          }}
        >
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  splashText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
});
