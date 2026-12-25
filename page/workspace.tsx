import { useState, type JSX } from "react";
import { Button, Card, Input, Label, Tabs, TextField } from "@heroui/react";
import type { QuickPeriod } from "./core.ts";

export type WorkspaceProps = {
  onPeriod: (period: QuickPeriod) => void;
  onApplyRange: () => void;
  onRefresh: () => void;
  onExport: () => void;
  onCopy: () => void;
  onRemoveBackground: () => void;
};

const periods = [
  { id: "day", label: "今日", compact: "日" },
  { id: "week", label: "近 7 日", compact: "周" },
  { id: "month", label: "近 30 日", compact: "月" },
  { id: "all", label: "全部", compact: "全部" },
] as const;

const settings = [
  { id: "export", label: "导出" },
  { id: "content", label: "内容" },
  { id: "fonts", label: "字体" },
  { id: "appearance", label: "外观" },
  { id: "modules", label: "模块" },
  { id: "models", label: "模型" },
];

const settingsIcons: Record<(typeof settings)[number]["id"], JSX.Element> = {
  export: <path d="M12 3v12m0 0-4-4m4 4 4-4M4 16v4h16v-4" />,
  content: <path d="M4 5h16M4 10h16M4 15h10M4 20h6" />,
  fonts: <path d="m3 19 6.5-15L16 19m-9.6-4h6.2M15 12h4m-2-2v8m-2-4h4" />,
  appearance: <path d="M12 3a9 9 0 1 0 0 18V3Zm1 0v9h8" />,
  modules: <path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4zm9 0h7v7h-7z" />,
  models: <path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5v-7ZM3 8.5l9 4.5 9-4.5M12 13v7M7.5 6.25l9 4.5" />,
};

export default function Workspace({ onPeriod, onApplyRange, onRefresh, onExport, onCopy, onRemoveBackground }: WorkspaceProps): JSX.Element {
  const [selectedSettings, setSelectedSettings] = useState("export");

  return (
    <>
      <header className="app-header">
        <a className="identity" href="#receipt-preview" aria-label="查看费用小票预览">
          <img src="icon.svg" alt="" width="32" height="32" />
          <span className="identity-copy">
            <small>MAGPIE GATEWAY</small>
            <strong>费用工作台</strong>
          </span>
        </a>
        <div className="header-actions">
          <span className="connection" id="connection-indicator" aria-live="polite"><i /><span>正在连接</span></span>
          <Button className="icon-button" id="refresh-button" type="button" isIconOnly variant="tertiary" aria-label="立即刷新网关用量" onPress={onRefresh}>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M16 6.5V3.5M16 6.5h-3M4.1 8A6 6 0 0 1 15 5.4l1 1.1M4 13.5v3M4 13.5h3m9-1.5A6 6 0 0 1 5 14.6l-1-1.1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </Button>
        </div>
      </header>

      <main className="dashboard">
        <aside className="sidebar" id="editor" aria-label="统计和小票控制面板">
          <Card className="filter-bar">
            <Card.Header className="filter-heading">
              <Card.Title id="period-heading">统计区间</Card.Title>
              <Card.Description id="last-updated">等待最新账单</Card.Description>
            </Card.Header>
            <Card.Content>
              <div className="period-options" role="group" aria-labelledby="period-heading">
                {periods.map((period, index) => (
                  <Button
                    className="period-button"
                    key={period.id}
                    type="button"
                    variant={index === 0 ? "secondary" : "tertiary"}
                    aria-label={period.label}
                    aria-pressed={index === 0}
                    data-period={period.id}
                    onPress={() => onPeriod(period.id)}
                  ><span className="period-label">{period.label}</span><span className="period-compact" aria-hidden="true">{period.compact}</span></Button>
                ))}
              </div>
              <details className="date-selection">
                <summary>
                  <span>指定日期或日期区间</span>
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </summary>
                <div className="date-panel">
                  <div className="date-field"><label htmlFor="selected-day">指定日期</label><Input id="selected-day" type="date" /></div>
                  <div className="range-fields">
                    <div className="date-field"><label htmlFor="range-start">开始日期</label><Input id="range-start" type="date" /></div>
                    <div className="date-field"><label htmlFor="range-end">结束日期</label><Input id="range-end" type="date" /></div>
                  </div>
                  <Button className="secondary-button full-width" id="apply-range" type="button" variant="secondary" onPress={onApplyRange}>应用日期区间</Button>
                  <p className="field-message" id="date-error" role="status" />
                </div>
              </details>
            </Card.Content>
          </Card>

          <Card className="settings-shell" aria-label="票面设置">
            <Tabs className="settings-tabs" selectedKey={selectedSettings} onSelectionChange={(key) => setSelectedSettings(String(key))}>
              <Tabs.ListContainer className="settings-tabs-container">
                <Tabs.List aria-label="设置分类">
                  {settings.map((setting) => (
                    <Tabs.Tab className="settings-tab" key={setting.id} id={setting.id} data-settings-tab={setting.id}>
                      <svg className="settings-tab-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{settingsIcons[setting.id]}</svg>
                      <span>{setting.label}</span>
                      <Tabs.Indicator />
                    </Tabs.Tab>
                  ))}
                </Tabs.List>
              </Tabs.ListContainer>

              <Tabs.Panel className="settings-panel" id="export" shouldForceMount>
                <div className="panel-heading"><h2>导出小票</h2><p>720 px 小票，可复制图片或保存高分辨率文件。</p></div>
                <div className="select-pair">
                  <TextField className="date-field" name="export-width"><Label>票面宽度</Label><Input id="export-width" defaultValue="720 px" readOnly /></TextField>
                  <div className="date-field"><label htmlFor="export-scale">清晰度倍率</label><select id="export-scale" defaultValue="2"><option value="1">1× · 720 px</option><option value="2">2× · 1440 px</option><option value="3">3× · 2160 px</option><option value="4">4× · 2880 px</option></select></div>
                </div>
                <div className="date-field"><label htmlFor="export-format">文件格式</label><select id="export-format"><option value="png">PNG · 透明背景可用</option><option value="jpeg">JPEG · 适合分享</option><option value="webp">WebP · 轻量</option><option value="svg">SVG · 矢量图形</option></select></div>
                <Button className="primary-button full-width" id="export-button" type="button" variant="primary" onPress={onExport}>
                  <svg aria-hidden="true" viewBox="0 0 20 20" fill="none"><path d="M10 3v9m0 0 3.2-3.2M10 12l-3.2-3.2M4.5 13.5v2h11v-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  <span>导出当前小票</span>
                </Button>
                <Button className="secondary-button full-width" id="copy-image-button" type="button" variant="secondary" onPress={onCopy}>复制渲染图片</Button>
                <p className="helper-copy">文字、区域字体与条码会随倍率等比放大。PNG、WebP 支持透明背景。</p>
                <p className="field-message" id="export-status" role="status" aria-live="polite" />
              </Tabs.Panel>

              <Tabs.Panel className="settings-panel" id="content" shouldForceMount>
                <div className="panel-heading"><h2>票面内容</h2><p>编辑小票标题和金额、Token 的展示方式。</p></div>
                <TextField className="date-field" name="brand-name"><Label>店面名称</Label><Input id="brand-name" maxLength={40} placeholder="MAGPIE GATEWAY" /></TextField>
                <TextField className="date-field" name="receipt-title"><Label>小票标题 <span className="field-hint">使用默认标题时按区间切换</span></Label><Input id="receipt-title" maxLength={40} placeholder="今日账单" /></TextField>
                <div className="select-pair">
                  <div className="date-field"><label htmlFor="currency">显示货币</label><select id="currency"><option value="auto">自动 · Magpie 设置</option><option value="USD">USD · 美元</option><option value="CNY">CNY · 人民币</option></select></div>
                  <div className="date-field"><label htmlFor="decimals">金额精度</label><select id="decimals"><option value="2">2 位</option><option value="3">3 位</option><option value="4">4 位</option><option value="6">6 位</option></select></div>
                </div>
                <div className="select-pair">
                  <div className="date-field"><label htmlFor="token-format">Token 显示格式</label><select id="token-format"><option value="grouped">分组数字 · 1,234</option><option value="compact">紧凑单位 · 1.2K</option><option value="full">完整单位 · 1,234 tokens</option></select></div>
                  <div className="date-field"><label htmlFor="token-unit">Token 单位换算</label><select id="token-unit"><option value="auto">自动 · K / M / B</option><option value="tokens">Token</option><option value="thousands">千 Token</option><option value="millions">百万 Token</option><option value="billions">十亿 Token</option></select></div>
                </div>
                <div id="note-field"><TextField className="date-field" name="receipt-note"><Label>自定义备注 <span className="field-hint">可在组件库添加到票面</span></Label><Input id="receipt-note" maxLength={100} placeholder="感谢使用 Magpie" /></TextField></div>
              </Tabs.Panel>

              <Tabs.Panel className="settings-panel" id="fonts" shouldForceMount>
                <div className="panel-heading"><h2>字体与排版</h2><p>搭配适合阅读或打印的字体，也可分别设置票面区域字体。</p></div>
                <div className="date-field"><label htmlFor="global-font">默认字体</label><select id="global-font" /></div>
                <div className="panel-subheading"><h3>区域字体</h3><span>各区域可跟随默认或独立指定</span></div>
                <div className="font-region-list" id="font-region-list" />
                <div className="panel-subheading"><h3>自定义字体</h3><span id="custom-font-count">0 / 12</span></div>
                <div className="font-upload">
                  <label className="upload-dropzone" htmlFor="font-file">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M12 16V5m0 0-4 4m4-4 4 4M5 16v2.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    <span><strong>选择字体文件</strong><small>WOFF2 · WOFF · TTF · OTF · 最大 16 MiB</small></span>
                    <input id="font-file" type="file" accept=".woff2,.woff,.ttf,.otf,font/woff2,font/woff,font/ttf,font/otf" />
                  </label>
                  <label className="check-row"><input id="apply-uploaded-font" type="checkbox" defaultChecked /><span>上传后设为默认字体</span></label>
                  <p className="font-status" id="font-status" aria-live="polite" />
                </div>
                <ul className="custom-font-list" id="custom-font-list" aria-label="已上传字体" />
              </Tabs.Panel>

              <Tabs.Panel className="settings-panel" id="appearance" shouldForceMount>
                <div className="panel-heading"><h2>纸张与背景</h2><p>配置小票配色、纸张材质和图像背景。</p></div>
                <fieldset className="color-settings">
                  <legend>票面配色</legend>
                  <label className="swatch" htmlFor="paper-color"><span>纸张</span><input id="paper-color" type="color" defaultValue="#f8f4ec" /></label>
                  <label className="swatch" htmlFor="ink-color"><span>字色</span><input id="ink-color" type="color" defaultValue="#282821" /></label>
                  <label className="swatch" htmlFor="accent-color"><span>强调色</span><input id="accent-color" type="color" defaultValue="#ad593f" /></label>
                </fieldset>
                <div className="date-field"><label htmlFor="paper-mode">背景方式</label><select id="paper-mode"><option value="paper">暖白纸张</option><option value="solid">纯色背景</option><option value="image">自定义图片背景</option><option value="transparent">无背景 · 透明</option></select></div>
                <div className="font-upload background-upload">
                  <label htmlFor="background-file">纸张图片 <span>PNG · JPEG · WebP · 最大 24 MiB</span></label>
                  <input id="background-file" type="file" accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp" />
                  <div className="font-actions"><Button className="text-button" id="remove-background" type="button" variant="tertiary" onPress={onRemoveBackground}>移除背景图片</Button><span id="background-status" aria-live="polite" /></div>
                  <div className="date-field"><label htmlFor="background-fit">背景图片铺排</label><select id="background-fit"><option value="cover">铺满纸张</option><option value="contain">完整显示</option><option value="repeat">平铺纹理</option></select></div>
                </div>
              </Tabs.Panel>

              <Tabs.Panel className="settings-panel" id="modules" shouldForceMount>
                <div className="panel-heading"><h2>票面模块</h2><p>调整小票内容顺序，并从组件库添加费用统计项目。</p></div>
                <div className="panel-subheading"><h3>票面图层</h3><span id="enabled-module-count">0 个模块</span></div>
                <ol className="layer-list" id="layer-list" aria-label="票面图层顺序" />
                <div className="module-options"><div className="date-field barcode-field" id="barcode-field"><label htmlFor="barcode-height">条形码高度 · px <span className="field-hint">64–240</span></label><input id="barcode-height" type="number" min={64} max={240} defaultValue={128} /></div></div>
                <div className="panel-subheading library-heading"><h3>组件库</h3><span id="library-module-count">0 个可用</span></div>
                <ul className="module-library" id="module-library" aria-label="可添加模块" />
              </Tabs.Panel>

              <Tabs.Panel className="settings-panel" id="models" shouldForceMount>
                <div className="panel-heading"><h2>模型归并与价格</h2><p>从网关记录和 New API 目录选取模型，将供应商 ID 合并后统一计价。</p></div>
                <div id="model-config-root" />
              </Tabs.Panel>
            </Tabs>
          </Card>

          <p className="settings-status" id="settings-status" role="status" aria-live="polite" />
          <a className="workspace-jump" href="#receipt-preview">查看小票预览 ↓</a>
        </aside>

        <section className="receipt-column" id="receipt-preview" aria-label="费用小票预览">
          <div className="preview-meta"><div><span className="eyebrow">LIVE PREVIEW</span><h2>小票预览</h2></div><span className="preview-dimension">720 px · 等比缩放</span></div>
          <div id="receipt-frame" className="receipt-frame">
            <article id="receipt" className="receipt" aria-label="Gateway 用量小票" aria-busy="true">
              <header className="receipt-heading">
                <div className="shop-row"><span className="brand-name" id="receipt-brand">MAGPIE GATEWAY</span></div>
                <div className="receipt-title-row"><h2 id="receipt-title-text">今日账单</h2></div>
                <div className="receipt-period"><span>账单周期</span><span id="receipt-period-text">读取中</span></div>
              </header>
              <div className="receipt-sections" id="receipt-sections"><div className="empty-state"><span className="loading-mark" aria-hidden="true" /><p>正在读取网关账单</p><small>正在从 Magpie 用量记录更新统计</small></div></div>
              <footer className="receipt-foot"><div className="unpriced-note" id="unpriced-note" hidden>部分调用缺少价格记录，已从已知费用中单独统计。</div><div className="status-block" id="load-state" role="status" aria-live="polite" hidden /></footer>
            </article>
          </div>
        </section>
      </main>
    </>
  );
}
