import { useRef, useState } from 'react';

const MAX_IMAGE_DIM = 1280;
const JPEG_QUALITY = 0.82;

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
        const ratio = Math.min(MAX_IMAGE_DIM / width, MAX_IMAGE_DIM / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
      resolve({
        previewUrl: dataUrl,
        base64: dataUrl.split(',')[1] || '',
        mimeType: 'image/jpeg',
        name: file.name
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không đọc được file ảnh.'));
    };

    img.src = objectUrl;
  });
}

export default function SimulatorTab({
  messages,
  input,
  setInput,
  image,
  setImage,
  audio,
  setAudio,
  loading,
  onSend,
  onClear
}) {
  const fileInputRef = useRef(null);
  const recorderRef = useRef(null);
  const [recording, setRecording] = useState(false);

  async function handleFileChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      alert('Ảnh gốc tối đa 15MB.');
      return;
    }

    try {
      const compressed = await compressImage(file);
      setImage(compressed);
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleToggleRecording() {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks = [];
      const recorder = new MediaRecorder(stream);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunks, { type: mimeType });
        const previewUrl = URL.createObjectURL(blob);
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = String(reader.result || '');
          setAudio({
            previewUrl,
            base64: dataUrl.split(',')[1] || '',
            mimeType: mimeType.split(';')[0]
          });
        };
        reader.readAsDataURL(blob);
      };

      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      alert('Không truy cập được micro. Hãy cấp quyền micro cho trình duyệt.');
    }
  }

  return (
    <div className="card">
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <strong>Chat thử trực tiếp với Gemini (ảnh nén, ghi âm & trích dẫn nguồn)</strong>
        <button type="button" className="btn btn-secondary" onClick={onClear}>
          Xoá lịch sử thử
        </button>
      </div>

      <div className="chat-box">
        {messages.length === 0 && (
          <span style={{ color: '#6b7280' }}>
            Chưa có tin nhắn. Hãy nhập câu hỏi, tải ảnh cây trồng hoặc ghi âm giọng nói để thử.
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
            {m.audioPreviewUrl && (
              <audio
                controls
                src={m.audioPreviewUrl}
                style={{ display: 'block', maxWidth: 250, marginBottom: 6 }}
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
            marginBottom: 8,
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
          <span style={{ fontSize: '0.85rem', flex: 1 }}>{image.name} (đã nén)</span>
          <button type="button" className="btn btn-secondary" onClick={() => setImage(null)}>
            Bỏ ảnh
          </button>
        </div>
      )}

      {audio && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            marginBottom: 8,
            padding: 8,
            background: '#f3f4f6',
            borderRadius: 8
          }}
        >
          <audio controls src={audio.previewUrl} style={{ flex: 1, height: 36 }} />
          <button type="button" className="btn btn-secondary" onClick={() => setAudio(null)}>
            Bỏ ghi âm
          </button>
        </div>
      )}

      <form onSubmit={onSend} style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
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
        <button
          type="button"
          className={`btn ${recording ? 'btn-danger' : 'btn-secondary'}`}
          onClick={handleToggleRecording}
          disabled={loading}
        >
          {recording ? 'Dừng ghi' : 'Ghi âm'}
        </button>
        <input
          style={{ flex: 1, minWidth: 180, padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }}
          placeholder="Nhập câu hỏi nông nghiệp hoặc mô tả ảnh..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={loading || recording}>
          {loading ? 'Đang trả lời...' : 'Gửi'}
        </button>
      </form>
    </div>
  );
}
