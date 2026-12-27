export default function ConfigTab({ config, setConfig, saving, onSave }) {
  return (
    <form className="card" onSubmit={onSave}>
      <div className="field" style={{ display: 'flex', flexDirection: 'row', gap: 20, flexWrap: 'wrap' }}>
        <label>
          <input
            type="checkbox"
            checked={config.isEnabled}
            onChange={(e) => setConfig({ ...config, isEnabled: e.target.checked })}
          />{' '}
          Kích hoạt trả lời tự động
        </label>
        <label>
          <input
            type="checkbox"
            checked={config.enableSearchGrounding !== false}
            onChange={(e) => setConfig({ ...config, enableSearchGrounding: e.target.checked })}
          />{' '}
          Bật Google Search Grounding (trích dẫn nguồn)
        </label>
      </div>

      <div className="grid-2">
        <div className="field">
          <label>Model Gemini</label>
          <input
            type="text"
            list="gemini-models"
            value={config.model}
            onChange={(e) => setConfig({ ...config, model: e.target.value })}
          />
          <datalist id="gemini-models">
            <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (Nhanh, tiết kiệm)</option>
            <option value="gemini-2.5-flash">gemini-2.5-flash (Cũ)</option>
            <option value="gemini-2.5-pro">gemini-2.5-pro (Suy luận sâu)</option>
          </datalist>
        </div>

        <div className="field">
          <label>Temperature (0 - 2)</label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="2"
            value={config.temperature}
            onChange={(e) => setConfig({ ...config, temperature: e.target.value })}
          />
        </div>

        <div className="field">
          <label>Số tin nhắn ngữ cảnh tối đa</label>
          <input
            type="number"
            min="0"
            max="50"
            value={config.maxHistoryMessages}
            onChange={(e) => setConfig({ ...config, maxHistoryMessages: e.target.value })}
          />
        </div>

        <div className="field">
          <label>Prefix kích hoạt trong Group (để trống = mọi tin)</label>
          <input
            type="text"
            value={config.groupTriggerPrefix}
            onChange={(e) => setConfig({ ...config, groupTriggerPrefix: e.target.value })}
          />
        </div>
      </div>

      <div className="field">
        <label>System Instruction (Vai trò & quy tắc của Bot)</label>
        <textarea
          rows={5}
          value={config.systemInstruction}
          onChange={(e) => setConfig({ ...config, systemInstruction: e.target.value })}
        />
      </div>

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? 'Đang lưu...' : 'Lưu cấu hình'}
      </button>
    </form>
  );
}
