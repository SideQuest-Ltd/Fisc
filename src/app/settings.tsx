import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { Colors } from '../constants/colors';
import useAuth from '../hooks/useAuth';
import { auth } from '../lib/firebase';
import { resetOnboarding } from '../lib/firebase/profile';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();

  const handleRetakeQuizConfirm = () => {
    Alert.alert(
      'Retake Quiz',
      'Are you sure you want to retake the onboarding quiz? This will reset your current budget settings and let you build a new plan.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Retake',
          style: 'destructive',
          onPress: async () => {
            if (!user) return;
            try {
              await resetOnboarding(user.uid);
              // The auth guard in _layout.tsx will automatically pick up the change
              // and redirect the user to the onboarding quiz.
            } catch (error) {
              console.error('Error resetting onboarding status:', error);
              Alert.alert('Error', 'Could not reset onboarding status. Please try again.');
            }
          },
        },
      ]
    );
  };

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await auth().signOut();
              // The auth guard in _layout.tsx will automatically pick up the sign-out
              // and redirect the user to the sign-in screen.
            } catch (error) {
              console.error('Error signing out:', error);
              Alert.alert('Error', 'Could not sign out. Please try again.');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Back navigation header */}
      <View style={styles.navHeader}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={Colors.primary} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="15 18 9 12 15 6" />
          </Svg>
          <Text style={styles.backText}>Back</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.pageTitle}>Settings</Text>

      {/* Account Info Card */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>Account</Text>
        <View style={styles.profileRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {user?.email ? user.email.charAt(0).toUpperCase() : 'U'}
            </Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.userEmail} numberOfLines={1} ellipsizeMode="tail">
              {user?.email ?? 'User'}
            </Text>
            <Text style={styles.profileStatus}>
              {profile?.onboarded ? 'Onboarding Complete' : 'Onboarding Pending'}
            </Text>
          </View>
        </View>
      </View>

      {/* Settings Actions Card */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>Actions</Text>

        {/* Retake Quiz Option */}
        <TouchableOpacity style={styles.settingsRow} onPress={handleRetakeQuizConfirm}>
          <View style={styles.rowLeft}>
            <Text style={styles.rowIcon}>📋</Text>
            <Text style={styles.rowTitle}>Retake Onboarding Quiz</Text>
          </View>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={Colors.muted} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="9 18 15 12 9 6" />
          </Svg>
        </TouchableOpacity>

        <View style={styles.divider} />

        {/* Sign Out Option */}
        <TouchableOpacity style={styles.settingsRow} onPress={handleSignOut}>
          <View style={styles.rowLeft}>
            <Text style={styles.rowIcon}>🚪</Text>
            <Text style={[styles.rowTitle, { color: Colors.expense }]}>Sign Out</Text>
          </View>
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={Colors.expense} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Polyline points="9 18 15 12 9 6" />
          </Svg>
        </TouchableOpacity>
      </View>

      <Text style={styles.versionText}>Fisc v1.0.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingTop: 60,
    paddingHorizontal: 16,
    paddingBottom: 48,
  },
  navHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingRight: 16,
    marginLeft: -4,
  },
  backText: {
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: '500',
    color: Colors.primary,
    marginLeft: 4,
  },
  pageTitle: {
    fontFamily: 'Geist',
    fontSize: 32,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 24,
    letterSpacing: -0.64,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2,
  },
  cardSectionTitle: {
    fontFamily: 'Geist',
    fontSize: 14,
    fontWeight: '600',
    color: Colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 16,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.secondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontFamily: 'Geist',
    fontSize: 20,
    fontWeight: '600',
    color: Colors.onSecondary,
  },
  profileInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  userEmail: {
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 2,
  },
  profileStatus: {
    fontFamily: 'Inter',
    fontSize: 14,
    color: Colors.muted,
  },
  settingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowIcon: {
    fontSize: 18,
  },
  rowTitle: {
    fontFamily: 'Inter',
    fontSize: 16,
    fontWeight: '500',
    color: Colors.text,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 4,
  },
  versionText: {
    fontFamily: 'Inter',
    fontSize: 12,
    color: Colors.muted,
    textAlign: 'center',
    marginTop: 24,
  },
});
