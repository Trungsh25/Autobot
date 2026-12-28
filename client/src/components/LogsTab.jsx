
export default function LogsTab({
  chats,
  selectedChatId,
  chatMessages,
  onReload,
  onSelectChat,
  onDeleteChat
}) {
  function formatTime(value) {
    if (!value) return 'Chưa có thời gian';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Thời gian không hợp lệ';
    return date.toLocaleString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh'
    });
  }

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
          {chats.length === 0 && (
            <span style={{ color: '#6b7280' }}>Chưa có dữ liệu.</span>
          )}

          {chats.map((c) => (
            <button
              key={c._id}
              type="button"
              className={`chat-item ${selectedChatId === c._id ? 'selected' : ''}`}
              onClick={() => onSelectChat(c._id)}
            >
              <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                {c._id}
              </div>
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
              {chatMessages.map((m) => {
                const isUser = m.role === 'user';
                const senderId = m.senderId ? String(m.senderId) : '';
                const senderName = String(m.senderName || '').trim();

                const hasName =
                  senderName &&
                  senderName.toLowerCase() !== 'unknown' &&
                  senderName !== senderId;

                return (
                  <div
                    key={m._id}
                    className={`msg ${isUser ? 'msg-user' : 'msg-model'}`}
                  >
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: '0.9rem',
                        marginBottom: 4
                      }}
                    >
                      {isUser
                        ? hasName
                          ? senderName
                          : 'Chưa xác định tên người gửi'
                        : 'Miu - Trợ lý AI'}
                    </div>

                    {isUser && (
                      <div
                        style={{
                          fontSize: '0.72rem',
                          opacity: 0.85,
                          marginBottom: 4,
                          overflowWrap: 'anywhere'
                        }}
                      >
                        Zalo ID: {senderId || 'Chưa có dữ liệu ID'}
                      </div>
                    )}

                    <div
                      style={{
                        fontSize: '0.72rem',
                        opacity: 0.8,
                        marginBottom: 8
                      }}
                    >
                      {formatTime(m.createdAt)}
                    </div>

                    {isUser && (!hasName || !senderId) && (
                      <div
                        style={{
                          background: '#fff3cd',
                          color: '#92400e',
                          padding: '5px 8px',
                          borderRadius: 5,
                          fontSize: '0.75rem',
                          marginBottom: 8
                        }}
                      >
                        Thiếu thông tin nhận diện người gửi.
                      </div>
                    )}

                    {m.imageUrl && (
                      <img
                        src={m.imageUrl}
                        alt="zalo-upload"
                        style={{
                          maxWidth: 220,
                          maxHeight: 180,
                          borderRadius: 6,
                          display: 'block',
                          marginBottom: 6
                        }}
                      />
                    )}

                    {m.audioUrl && (
                      <audio
                        controls
                        src={m.audioUrl}
                        style={{
                          display: 'block',
                          maxWidth: 250,
                          marginBottom: 6
                        }}
                      />
                    )}

                    <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {m.text}
                    </div>

                    {Array.isArray(m.sources) && m.sources.length > 0 && (
                      <div
                        style={{
                          marginTop: 8,
                          paddingTop: 6,
                          borderTop: '1px solid #e5e7eb',
                          fontSize: '0.8rem'
                        }}
                      >
                        <strong>Nguồn tham khảo:</strong>

                        <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                          {m.sources.map((s, sIdx) => (
                            <li key={sIdx}>
                              <a href={s.uri} target="_blank" rel="noreferrer">
                                {s.title || s.uri}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <span style={{ color: '#6b7280' }}>
            Chọn một cuộc hội thoại để xem chi tiết.
          </span>
        )}
      </div>
    </div>
  );
}
