import { useEffect, useState } from 'react';
import { api, getStoredAdminKey, setStoredAdminKey } from './api.js';
import ConfigTab from './components/ConfigTab.jsx';
import LogsTab from './components/LogsTab.jsx';
import SimulatorTab from './components/SimulatorTab.jsx';
import WebhookTab from './components/WebhookTab.jsx';

const TABS = [
  { id: 'config', label: 'Cấu hình Bot' },
  { id: 'simulator', label: 'Test Bot' },
  { id: 'webhook', label: 'Webhook Zalo' },
  { id: 'logs', label: 'Lịch sử Chat' }
];

export default function App() {
  const [activeTab, setActiveTab] = useState('config');
  const [status, setStatus] = useState(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [adminKeyInput, setAdminKeyInput] = useState(getStoredAdminKey);

  const [config, setConfig] = useState({
    isEnabled: true,
    enableSearchGrounding: true,
    model: 'gemini-3.5-flash-lite',
    systemInstruction: '',
    temperature: 0.3,
    maxHistoryMessages: 10,
    groupTriggerPrefix: '/ai'
  });
  const [savingConfig, setSavingConfig] = useState(false);

  const [simInput, setSimInput] = useState('');
  const [simImage, setSimImage] = useState(null);
  const [simAudio, setSimAudio] = useState(null);
  const [simMessages, setSimMessages] = useState([]);
  const [simLoading, setSimLoading] = useState(false);

  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [webhookInfo, setWebhookInfo] = useState(null);
  const [webhookLoading, setWebhookLoading] = useState(false);

  const [chats, setChats] = useState([]);
  const [selectedChatId, setSelectedChatId] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);

  function handleError(err, prefix = '') {
    if (err?.status === 401) {
      setNeedsAuth(true);
    }
    setStatus({ type: 'err', text: prefix ? `${prefix}: ${err.message}` : err.message });
  }

  function loadConfig() {
    api
      .getConfig()
      .then((res) => {
        setNeedsAuth(false);
        setConfig(res.config);
      })
      .catch((err) => handleError(err, 'Không tải được cấu hình'));
  }

  useEffect(() => {
    loadConfig();
  }, []);

  useEffect(() => {
    if (activeTab === 'logs') {
      loadChats();
    } else if (activeTab === 'simulator') {
      api
        .getChatMessages('web-simulator')
        .then((res) => setSimMessages(res.messages))
        .catch(() => {});
    }
  }, [activeTab]);

  function loadChats() {
    api
      .listChats()
      .then((res) => setChats(res.chats))
      .catch((err) => handleError(err));
  }

  function handleSaveAdminKey(e) {
    e.preventDefault();
    setStoredAdminKey(adminKeyInput);
    setStatus(null);
    loadConfig();
  }

  async function handleSaveConfig(e) {
    e.preventDefault();
    setSavingConfig(true);
    setStatus(null);
    try {
      const res = await api.updateConfig({
        ...config,
        temperature: Number(config.temperature),
        maxHistoryMessages: Number(config.maxHistoryMessages)
      });
      setConfig(res.config);
      setStatus({ type: 'ok', text: 'Đã lưu cấu hình bot.' });
    } catch (err) {
      handleError(err);
    } finally {
      setSavingConfig(false);
    }
  }

  async function handleSendSimulator(e) {
    e.preventDefault();
    if ((!simInput.trim() && !simImage && !simAudio) || simLoading) return;
    const text = simInput.trim();
    const currentImage = simImage;
    const currentAudio = simAudio;
    setSimInput('');
    setSimImage(null);
    setSimAudio(null);
    setSimMessages((prev) => [
      ...prev,
      {
        role: 'user',
        text: text || (currentAudio ? '[Đã gửi tin nhắn thoại]' : '[Đã gửi hình ảnh]'),
        previewUrl: currentImage?.previewUrl,
        audioPreviewUrl: currentAudio?.previewUrl
      }
    ]);
    setSimLoading(true);
    setStatus(null);
    try {
      const res = await api.testChat({
        chatId: 'web-simulator',
        text,
        imageBase64: currentImage?.base64,
        imageMimeType: currentImage?.mimeType,
        audioBase64: currentAudio?.base64,
        audioMimeType: currentAudio?.mimeType
      });
      setSimMessages((prev) => [
        ...prev,
        { role: 'model', text: res.reply, sources: res.sources || [] }
      ]);
    } catch (err) {
      handleError(err);
    } finally {
      setSimLoading(false);
    }
  }

  async function handleClearSimulator() {
    try {
      await api.clearChatMessages('web-simulator');
      setSimMessages([]);
    } catch (err) {
      handleError(err);
    }
  }

  async function handleCheckWebhook() {
    setWebhookLoading(true);
    setStatus(null);
    try {
      const res = await api.getWebhookInfo();
      setWebhookInfo(res.data);
    } catch (err) {
      handleError(err);
    } finally {
      setWebhookLoading(false);
    }
  }

  async function handleSetWebhook(e) {
    e.preventDefault();
    setWebhookLoading(true);
    setStatus(null);
    try {
      const res = await api.setWebhook(webhookUrl, webhookSecret);
      setWebhookInfo(res.data);
      setStatus({ type: 'ok', text: 'Đã đăng ký Webhook với Zalo.' });
    } catch (err) {
      handleError(err);
    } finally {
      setWebhookLoading(false);
    }
  }

  async function handleDeleteWebhook() {
    setWebhookLoading(true);
    setStatus(null);
    try {
      const res = await api.deleteWebhook();
      setWebhookInfo(res.data);
      setStatus({ type: 'ok', text: 'Đã xoá Webhook.' });
    } catch (err) {
      handleError(err);
    } finally {
      setWebhookLoading(false);
    }
  }

  async function handleSelectChat(chatId) {
    setSelectedChatId(chatId);
    try {
      const res = await api.getChatMessages(chatId);
      setChatMessages(res.messages);
    } catch (err) {
      handleError(err);
    }
  }

  async function handleDeleteChat(chatId) {
    try {
      await api.clearChatMessages(chatId);
      setChatMessages([]);
      setSelectedChatId(null);
      loadChats();
    } catch (err) {
      handleError(err);
    }
  }

  return (
    <div className="layout">
      <header className="header">
        <h1>Zalo Bot + Gemini AI</h1>
        <span>Trạng thái: {config.isEnabled ? 'Đang bật' : 'Đang tắt'}</span>
      </header>

      {needsAuth && (
        <form className="card" onSubmit={handleSaveAdminKey} style={{ display: 'flex', gap: 8 }}>
          <input
            type="password"
            style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }}
            placeholder="Nhập ADMIN_API_KEY để xác thực..."
            value={adminKeyInput}
            onChange={(e) => setAdminKeyInput(e.target.value)}
          />
          <button type="submit" className="btn btn-primary">
            Đăng nhập
          </button>
        </form>
      )}

      <nav className="tabs">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => {
              setStatus(null);
              setActiveTab(tab.id);
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {status && (
        <div className={`alert ${status.type === 'ok' ? 'alert-ok' : 'alert-err'}`}>
          {status.text}
        </div>
      )}

      {activeTab === 'config' && (
        <ConfigTab
          config={config}
          setConfig={setConfig}
          saving={savingConfig}
          onSave={handleSaveConfig}
        />
      )}

      {activeTab === 'simulator' && (
        <SimulatorTab
          messages={simMessages}
          input={simInput}
          setInput={setSimInput}
          image={simImage}
          setImage={setSimImage}
          audio={simAudio}
          setAudio={setSimAudio}
          loading={simLoading}
          onSend={handleSendSimulator}
          onClear={handleClearSimulator}
        />
      )}

      {activeTab === 'webhook' && (
        <WebhookTab
          webhookUrl={webhookUrl}
          setWebhookUrl={setWebhookUrl}
          webhookSecret={webhookSecret}
          setWebhookSecret={setWebhookSecret}
          webhookInfo={webhookInfo}
          loading={webhookLoading}
          onSet={handleSetWebhook}
          onCheck={handleCheckWebhook}
          onDelete={handleDeleteWebhook}
        />
      )}

      {activeTab === 'logs' && (
        <LogsTab
          chats={chats}
          selectedChatId={selectedChatId}
          chatMessages={chatMessages}
          onReload={loadChats}
          onSelectChat={handleSelectChat}
          onDeleteChat={handleDeleteChat}
        />
      )}
    </div>
  );
}
