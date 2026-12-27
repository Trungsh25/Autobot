export default function WebhookTab({
  webhookUrl,
  setWebhookUrl,
  webhookSecret,
  setWebhookSecret,
  webhookInfo,
  loading,
  onSet,
  onCheck,
  onDelete
}) {
  return (
    <div className="card">
      <form onSubmit={onSet}>
        <div className="field">
          <label>Webhook HTTPS URL (vd: https://domain.com/api/webhook/zalo)</label>
          <input
            type="url"
            placeholder="https://your-ngrok-or-domain/api/webhook/zalo"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label>Secret Token (tùy chọn, khớp với ZALO_WEBHOOK_SECRET)</label>
          <input
            type="text"
            placeholder="Tối thiểu 8 ký tự"
            value={webhookSecret}
            onChange={(e) => setWebhookSecret(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            Đăng ký Webhook
          </button>
          <button type="button" className="btn btn-secondary" onClick={onCheck} disabled={loading}>
            Kiểm tra Webhook
          </button>
          <button type="button" className="btn btn-danger" onClick={onDelete} disabled={loading}>
            Xoá Webhook
          </button>
        </div>
      </form>
      {webhookInfo && (
        <div style={{ marginTop: 16 }}>
          <strong>Phản hồi từ Zalo API:</strong>
          <pre>{JSON.stringify(webhookInfo, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
