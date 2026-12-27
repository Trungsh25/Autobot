export default function LogsTab({
  chats,
  selectedChatId,
  chatMessages,
  onReload,
  onSelectChat,
  onDeleteChat
}) {
  return (
    <div className="card split-pane">
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
          <strong>Cuộc hội thoại</strong>
          <button type="button" className="btn btn-secondary" onClick={onReload}>
            Tải lại
          </button>
        </div>
        <div className="chat-list">
          {chats.length === 0 && <span style={{ color: '#6b7280' }}>Chưa có dữ liệu.</span>}
          {chats.map((c) => (
            <button
              key={c._id}
              type="button"
              className={`chat-item ${selectedChatId === c._id ? 'selected' : ''}`}
              onClick={() => onSelectChat(c._id)}
            >
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{c._id}</div>
              <div style={{ fontSize: '0.8rem', color: '#6b7280' }}>
                {c.chatType} · {c.messageCount} tin
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        {selectedChatId ? (
          <>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10
              }}
            >
              <strong>Chat ID: {selectedChatId}</strong>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onDeleteChat(selectedChatId)}
              >
                Xoá lịch sử
              </button>
            </div>
            <div className="chat-box">
              {chatMessages.map((m) => (
                <div key={m._id} className={`msg ${m.role === 'user' ? 'msg-user' : 'msg-model'}`}>
                  {m.text}
                </div>
              ))}
            </div>
          </>
        ) : (
          <span style={{ color: '#6b7280' }}>Chọn một cuộc hội thoại để xem chi tiết.</span>
        )}
      </div>
    </div>
  );
}
