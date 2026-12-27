import { useRef } from 'react';

export default function SimulatorTab({
  messages,
  input,
  setInput,
  image,
  setImage,
  loading,
  onSend,
  onClear
}) {
  const fileInputRef = useRef(null);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      alert('Ảnh tối đa 10MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      setImage({
        previewUrl: dataUrl,
        base64,
        mimeType: file.type || 'image/jpeg',
        name: file.name
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <strong>Chat thử trực tiếp với Gemini (hỗ trợ ảnh & trích dẫn nguồn)</strong>
        <button type="button" className="btn btn-secondary" onClick={onClear}>
          Xoá lịch sử thử
        </button>
      </div>

      <div className="chat-box">
        {messages.length === 0 && (
          <span style={{ color: '#6b7280' }}>
            Chưa có tin nhắn. Hãy nhập câu hỏi hoặc tải ảnh cây trồng/sâu bệnh lên để thử.
          </span>
        )}
        {messages.map((m, idx) => (
          <div key={idx} className={`msg ${m.role === 'user' ? 'msg-user' : 'msg-model'}`}>
            {m.previewUrl && (
              <img
                src={m.previewUrl}
                alt="uploaded"
                style={{
                  maxWidth: 220,
                  maxHeight: 180,
                  borderRadius: 6,
                  display: 'block',
                  marginBottom: 6
                }}
              />
            )}
            <div>{m.text}</div>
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
        ))}
      </div>

      {image && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 10,
            padding: 8,
            background: '#f3f4f6',
            borderRadius: 8
          }}
        >
          <img
            src={image.previewUrl}
            alt="preview"
            style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 6 }}
          />
          <span style={{ fontSize: '0.85rem', flex: 1 }}>{image.name}</span>
          <button type="button" className="btn btn-secondary" onClick={() => setImage(null)}>
            Bỏ ảnh
          </button>
        </div>
      )}

      <form onSubmit={onSend} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => fileInputRef.current?.click()}
          disabled={loading}
        >
          Chọn ảnh
        </button>
        <input
          style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }}
          placeholder="Nhập câu hỏi nông nghiệp hoặc mô tả ảnh..."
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
