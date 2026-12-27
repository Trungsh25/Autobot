export default function SimulatorTab({ messages, input, setInput, loading, onSend, onClear }) {
  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <strong>Chat thử trực tiếp với Gemini (dùng cấu hình hiện tại)</strong>
        <button type="button" className="btn btn-secondary" onClick={onClear}>
          Xoá lịch sử thử
        </button>
      </div>
      <div className="chat-box">
        {messages.length === 0 && (
          <span style={{ color: '#6b7280' }}>Chưa có tin nhắn. Hãy nhập câu hỏi bên dưới.</span>
        )}
        {messages.map((m, idx) => (
          <div key={idx} className={`msg ${m.role === 'user' ? 'msg-user' : 'msg-model'}`}>
            {m.text}
          </div>
        ))}
      </div>
      <form onSubmit={onSend} style={{ display: 'flex', gap: 8 }}>
        <input
          style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }}
          placeholder="Nhập tin nhắn test..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Đang trả lời...' : 'Gửi'}
        </button>
      </form>
    </div>
  );
}
