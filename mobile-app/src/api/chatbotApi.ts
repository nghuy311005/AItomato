import {
  API_BASE_URL,
  API_TIMEOUT_MS,
  USE_REAL_BACKEND,
} from '../config/constants';
import {
  BackendChatRequest,
  BackendChatResponse,
  ChatMessage,
  DiseaseInfo,
} from '../types';
import {
  ALL_DISEASES,
  fetchWithTimeout,
  getDiseaseById,
  simulateNetworkDelay,
} from './client';

export const SUGGESTED_CHAT_QUESTIONS: string[] = [
  'Cách trị bệnh Mốc sương muộn chuẩn VietGAP?',
  'Độ ẩm 88% ở Đà Lạt cần phòng bệnh gì?',
  'Cách pha thuốc trừ Nhện đỏ bình 20 lít?',
  'Thời gian cách ly (PHI) là gì và bao lâu?',
  'Phân biệt Cháy lá sớm và Đốm lá Septoria?',
];

const DISEASE_KEYWORDS: { diseaseId: string; keywords: string[] }[] = [
  {
    diseaseId: 'Late_blight',
    keywords: ['mốc sương muộn', 'mốc sương', 'cháy lá muộn', 'late blight', 'ridomil', 'sương muối', 'phytophthora'],
  },
  {
    diseaseId: 'Early_blight',
    keywords: ['mốc sương sớm', 'cháy lá sớm', 'early blight', 'bia bắn', 'score', 'alternaria'],
  },
  {
    diseaseId: 'Bacterial_spot',
    keywords: ['đốm vi khuẩn', 'vi khuẩn', 'bacterial spot', 'kasumin', 'sũng nước'],
  },
  {
    diseaseId: 'Leaf_Mold',
    keywords: ['mốc lá', 'leaf mold', 'daconil', 'nhà kính'],
  },
  {
    diseaseId: 'Septoria_leaf_spot',
    keywords: ['septoria', 'đốm lá septoria', 'manzate', 'chấm đen li ti'],
  },
  {
    diseaseId: 'Spider_mites',
    keywords: ['nhện đỏ', 'spider', 'ortus', 'mạng tơ', 'bụi cám'],
  },
  {
    diseaseId: 'Tomato_mosaic_virus',
    keywords: ['khảm lá', 'mosaic', 'tomv', 'dương xỉ', 'exin'],
  },
  {
    diseaseId: 'Target_Spot',
    keywords: ['đốm vòng', 'target spot', 'amistar', 'thủng rách'],
  },
  {
    diseaseId: 'Tomato_Yellow_Leaf_Curl_Virus',
    keywords: ['xoăn vàng lá', 'xoăn lá', 'tylcv', 'bọ phấn trắng', 'oshin'],
  },
  {
    diseaseId: 'Tomato_healthy',
    keywords: ['khỏe mạnh', 'chăm sóc', 'phân bón lá', 'canxi-bo'],
  },
];

const inferSuggestedDiseaseId = (text: string): string | undefined => {
  const lowered = text.toLowerCase();
  const matched = DISEASE_KEYWORDS.find((entry) =>
    entry.keywords.some((kw) => lowered.includes(kw))
  );
  return matched?.diseaseId;
};

const formatDiseaseAdvice = (disease: DiseaseInfo): string => {
  const { vietgap_protocol: proto } = disease;
  const rotations =
    proto.rotation_medicines.length > 0
      ? `\n• Thuốc luân phiên chống kháng: ${proto.rotation_medicines.join(', ')}`
      : '';

  return (
    `📋 **Phác đồ VietGAP: ${disease.name_vi}**\n` +
    `• Tác nhân: ${disease.pathogen}\n` +
    `• Thuốc ưu tiên: ${proto.primary_medicine}\n` +
    `• Liều lượng bình 20L: ${proto.dosage}\n` +
    `• Kỹ thuật phun: ${proto.spraying_technique}` +
    `${rotations}\n` +
    `• Thời gian cách ly (PHI): **${proto.phi_days} ngày** (${proto.phi_note})\n\n` +
    `🛡️ Phòng ngừa: ${disease.prevention[0]}`
  );
};

export const askAgronomistAi = async (
  question: string
): Promise<ChatMessage> => {
  const trimmedQuestion = question.trim();

  if (USE_REAL_BACKEND && trimmedQuestion.length > 0) {
    try {
      const payload: BackendChatRequest = { message: trimmedQuestion };
      const response = await fetchWithTimeout(
        `${API_BASE_URL}/chat`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
        Math.max(API_TIMEOUT_MS, 15000)
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      const data = (await response.json()) as BackendChatResponse;
      const suggestedDiseaseId =
        inferSuggestedDiseaseId(trimmedQuestion) ??
        inferSuggestedDiseaseId(data.reply);
      const matchedDisease = suggestedDiseaseId
        ? getDiseaseById(suggestedDiseaseId)
        : undefined;

      return {
        id: `msg-ai-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        source: data.source,
        timestamp: new Date().toISOString(),
        suggestedDiseaseId,
        quickReplies: matchedDisease
          ? [
              `Xem chi tiết ${matchedDisease.name_vi}`,
              'Thời gian cách ly (PHI) là bao lâu?',
              'Độ ẩm 88% cần lưu ý gì?',
            ]
          : [
              'Cách trị Mốc sương muộn',
              'Thuốc trừ Nhện đỏ bình 20L',
              'Cách phòng bệnh mùa ẩm 88%',
            ],
      };
    } catch (error) {
      console.warn(
        '[chatbotApi] Backend unreachable or failed, using offline VietGAP rule engine:',
        error
      );
    }
  }

  await simulateNetworkDelay();
  const q = trimmedQuestion.toLowerCase();

  let replyContent = '';
  let suggestedDiseaseId: string | undefined;
  let quickReplies: string[] = [
    'Cách trị Mốc sương muộn',
    'Thuốc trừ Nhện đỏ bình 20L',
    'Cách phòng bệnh mùa ẩm 88%',
  ];

  if (
    (q.includes('phân biệt') || q.includes('khác nhau')) &&
    (q.includes('cháy lá sớm') || q.includes('septoria'))
  ) {
    suggestedDiseaseId = 'Early_blight';
    replyContent =
      `🔍 **Phân biệt Cháy lá sớm & Đốm lá Septoria:**\n\n` +
      `1️⃣ **Cháy lá sớm (Early Blight):** Vết đốm nâu sẫm kích thước lớn hơn (5–15mm), bên trong có **vòng tròn đồng tâm giống hình bia bắn**. Thuốc đặc trị: Score 250EC (10ml/bình 20L, PHI 7 ngày).\n\n` +
      `2️⃣ **Đốm lá Septoria:** Rất nhiều đốm tròn nhỏ (2–4mm), **tâm màu xám trắng** và có **chấm đen li ti** ở giữa. Thuốc đặc trị: Manzate 200 80WP (40g/bình 20L, PHI 7 ngày).\n\n` +
      `💡 Cả hai đều xuất hiện từ lá già phía gốc, nên tỉa bỏ lá chân trước khi phun.`;
  } else if (q.includes('phi') || q.includes('cách ly') || q.includes('thu hoạch')) {
    suggestedDiseaseId = 'Late_blight';
    replyContent =
      `⏱️ **Thời gian cách ly (PHI - Pre-Harvest Interval) theo chuẩn VietGAP:**\n\n` +
      `PHI là số ngày tối thiểu phải ngừng phun thuốc trước khi thu hoạch quả để đảm bảo dư lượng dưới ngưỡng an toàn.\n\n` +
      `• **Ridomil Gold 68WG (Mốc sương muộn):** 14 ngày\n` +
      `• **Score 250EC / Daconil 75WP / Manzate 200:** 7 ngày\n` +
      `• **Kasumin 2SL / Ortus 5SC / Oshin 20WP:** 5 ngày\n` +
      `• **Chế phẩm sinh học Exin 4.5HP:** 1–2 ngày\n\n` +
      `Bạn có thể ghi nhật ký phun trong mục **Vườn cây** để app tự đếm ngược ngày an toàn thu hoạch!`;
  } else if (
    q.includes('độ ẩm') ||
    q.includes('88%') ||
    q.includes('đà lạt') ||
    q.includes('thời tiết') ||
    q.includes('mưa')
  ) {
    const lateBlight = getDiseaseById('Late_blight');
    suggestedDiseaseId = 'Late_blight';
    replyContent =
      `🌦️ **Khuyến cáo thời tiết Đà Lạt (24°C, Độ ẩm 88%):**\n\n` +
      `Độ ẩm > 80% là điều kiện lý tưởng để **Bệnh Mốc sương muộn** (*Phytophthora infestans*) và **Bệnh Mốc lá** bùng phát trong nhà kính.\n\n` +
      `✅ **Việc cần làm ngay:**\n` +
      `1. Mở cửa thông gió nhà kính từ 8h–15h để hạ ẩm xuống dưới 80%.\n` +
      `2. Ngừng tưới phun mưa sau 15h chiều.\n` +
      `3. Kiểm tra mặt dưới lá gốc; nếu thấy lớp tơ nấm trắng mịn, phun ngay **${lateBlight.vietgap_protocol.primary_medicine}** (${lateBlight.vietgap_protocol.dosage}).`;
  } else {
    const matched = DISEASE_KEYWORDS.find((entry) =>
      entry.keywords.some((kw) => q.includes(kw))
    );

    if (matched) {
      const disease = getDiseaseById(matched.diseaseId);
      suggestedDiseaseId = disease.id;
      replyContent = formatDiseaseAdvice(disease);
      quickReplies = [
        `Xem chi tiết ${disease.name_vi}`,
        'Thời gian cách ly (PHI) là bao lâu?',
        'Độ ẩm 88% cần lưu ý gì?',
      ];
    } else if (q.includes('danh sách') || q.includes('mấy bệnh') || q.includes('10')) {
      const names = ALL_DISEASES.map((d, idx) => `${idx + 1}. ${d.name_vi}`).join('\n');
      replyContent =
        `📚 **TomatoCare AI hiện hỗ trợ nhận diện 10 trạng thái lá cà chua:**\n\n${names}\n\nBạn có thể nhấn vào tab **Thư viện** hoặc chụp ảnh lá ở tab **Quét AI** để tra cứu phác đồ chi tiết.`;
    } else {
      replyContent =
        `🌱 **Chào bác nông dân! Tôi là Trợ lý Kỹ sư Nông học TomatoCare AI.**\n\n` +
        `Tôi có thể hỗ trợ bác theo chuẩn VietGAP về:\n` +
        `• Tra cứu triệu chứng & thuốc đặc trị 10 bệnh cà chua\n` +
        `• Hướng dẫn liều lượng pha cho bình 20 lít nước\n` +
        `• Tính ngày cách ly an toàn (PHI) trước thu hoạch\n` +
        `• Phòng nấm bệnh khi thời tiết Đà Lạt ẩm cao (88%)\n\n` +
        `Bác hãy nhập tên bệnh (VD: *Mốc sương*, *Nhện đỏ*, *Xoăn vàng lá*) hoặc chọn gợi ý bên dưới nhé!`;
    }
  }

  return {
    id: `msg-ai-${Date.now()}`,
    role: 'assistant',
    content: replyContent,
    source: 'offline_fallback',
    timestamp: new Date().toISOString(),
    suggestedDiseaseId,
    quickReplies,
  };
};
