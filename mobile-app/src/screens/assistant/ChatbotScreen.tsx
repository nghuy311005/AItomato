import { Ionicons } from '@expo/vector-icons';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  askAgronomistAi,
  SUGGESTED_CHAT_QUESTIONS,
} from '../../api/chatbotApi';
import { getDiseaseById } from '../../api/client';
import { COLORS, LAYOUT } from '../../config/constants';
import { ChatMessage, MainTabParamList, RootStackParamList } from '../../types';
import { formatDateTimeVi } from '../../utils/formatters';

type ChatNavProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'AssistantTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome-msg',
  role: 'assistant',
  content:
    'Xin chào bác nông dân! Tôi là Trợ lý Kỹ sư Nông học TomatoCare AI.\n\nTôi sẵn sàng tư vấn triệu chứng 10 bệnh cà chua, cách pha thuốc bình 20 lít, thời gian cách ly PHI chuẩn VietGAP và phòng nấm khi độ ẩm cao tại Đà Lạt.',
  timestamp: new Date().toISOString(),
  quickReplies: SUGGESTED_CHAT_QUESTIONS.slice(0, 3),
};

export const ChatbotScreen: React.FC = () => {
  const navigation = useNavigation<ChatNavProp>();
  const listRef = useRef<FlatList<ChatMessage> | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isSending) {
      return;
    }

    const userMsg: ChatMessage = {
      id: `msg-user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsSending(true);

    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);

    const aiReply = await askAgronomistAi(trimmed);
    setMessages((prev) => [...prev, aiReply]);
    setIsSending(false);

    setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    const suggestedDisease = item.suggestedDiseaseId
      ? getDiseaseById(item.suggestedDiseaseId)
      : undefined;

    return (
      <View
        style={[
          styles.msgRow,
          isUser ? styles.msgRowUser : styles.msgRowAssistant,
        ]}
      >
        {!isUser ? (
          <View style={styles.avatar}>
            <Ionicons name="leaf" size={16} color={COLORS.white} />
          </View>
        ) : null}

        <View
          style={[
            styles.bubble,
            isUser ? styles.bubbleUser : styles.bubbleAssistant,
          ]}
        >
          <Text
            style={[
              styles.msgText,
              isUser ? styles.msgTextUser : styles.msgTextAssistant,
            ]}
          >
            {item.content.replace(/\*\*/g, '')}
          </Text>

          {suggestedDisease ? (
            <TouchableOpacity
              style={styles.diseaseShortcut}
              onPress={() =>
                navigation.navigate('DiseaseDetail', {
                  diseaseId: suggestedDisease.id,
                })
              }
            >
              <Ionicons name="book-outline" size={15} color={COLORS.primary} />
              <Text style={styles.diseaseShortcutText}>
                Mở phác đồ: {suggestedDisease.name_vi}
              </Text>
              <Ionicons name="arrow-forward" size={14} color={COLORS.primary} />
            </TouchableOpacity>
          ) : null}

          <Text
            style={[
              styles.timeText,
              isUser ? styles.timeTextUser : styles.timeTextAssistant,
            ]}
          >
            {formatDateTimeVi(item.timestamp)}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerBadge}>
          <Ionicons name="sparkles" size={18} color={COLORS.white} />
        </View>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Trợ lý Kỹ sư Nông học AI</Text>
          <Text style={styles.headerSub}>
            Tư vấn bệnh cà chua & phác đồ chuẩn VietGAP (Offline)
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 84 : 0}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.chatList}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            isSending ? (
              <View style={styles.typingRow}>
                <ActivityIndicator size="small" color={COLORS.primary} />
                <Text style={styles.typingText}>
                  Kỹ sư AI đang tra cứu phác đồ VietGAP...
                </Text>
              </View>
            ) : undefined
          }
        />

        {/* Quick Questions Bar */}
        <View style={styles.quickBarWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickBar}
          >
            {SUGGESTED_CHAT_QUESTIONS.map((q) => (
              <TouchableOpacity
                key={q}
                style={styles.quickChip}
                onPress={() => sendMessage(q)}
                disabled={isSending}
              >
                <Text style={styles.quickChipText}>{q}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Composer */}
        <View style={styles.composer}>
          <TextInput
            style={styles.input}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Hỏi về thuốc, liều pha 20L, ngày cách ly PHI..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            maxLength={400}
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              (!inputText.trim() || isSending) && styles.sendBtnDisabled,
            ]}
            onPress={() => sendMessage(inputText)}
            disabled={!inputText.trim() || isSending}
          >
            <Ionicons name="send" size={18} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
  },
  headerBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  chatList: {
    padding: 14,
    paddingBottom: 16,
    gap: 12,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowAssistant: {
    justifyContent: 'flex-start',
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bubble: {
    maxWidth: '82%',
    borderRadius: 16,
    padding: 12,
    gap: 6,
    ...LAYOUT.cardShadow,
  },
  bubbleUser: {
    backgroundColor: COLORS.primary,
    borderBottomRightRadius: 4,
  },
  bubbleAssistant: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderBottomLeftRadius: 4,
  },
  msgText: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  msgTextUser: {
    color: COLORS.white,
  },
  msgTextAssistant: {
    color: COLORS.textPrimary,
  },
  diseaseShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.softTint,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
    marginTop: 2,
  },
  diseaseShortcutText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.primary,
  },
  timeText: {
    fontSize: 10.5,
  },
  timeTextUser: {
    color: '#C8E6C9',
    textAlign: 'right',
  },
  timeTextAssistant: {
    color: COLORS.textMuted,
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 38,
    paddingTop: 4,
  },
  typingText: {
    fontSize: 12.5,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  quickBarWrap: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    backgroundColor: COLORS.card,
  },
  quickBar: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  quickChip: {
    backgroundColor: COLORS.softTint,
    borderWidth: 1,
    borderColor: '#C8E6C9',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: COLORS.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF3EE',
  },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: '#F5F8F5',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});
