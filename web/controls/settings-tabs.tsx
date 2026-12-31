import { useRef, useState, type JSX, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { Tabs } from "@heroui/react";
import { ChartPieSliceIcon } from "@phosphor-icons/react/dist/csr/ChartPieSlice";
import { CubeIcon } from "@phosphor-icons/react/dist/csr/Cube";
import { PaletteIcon } from "@phosphor-icons/react/dist/csr/Palette";
import { SquaresFourIcon } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { ExportIcon } from "@phosphor-icons/react/dist/csr/Export";
import { type UsageSelection, type UsageSummary } from "../domain/core.ts";
import AppearanceControls from "../appearance/appearance-controls.tsx";
import ModelConfig, { type ModelConfigProps } from "../models/config.tsx";
import { type Options, type Update } from "../platform/settings.ts";
import ModuleControls from "./modules.tsx";
import OverviewPanel from "./overview.tsx";
import DisplayControls from "./display-controls.tsx";
import HeaderControls from "./header-controls.tsx";

gsap.registerPlugin(useGSAP);

const SETTINGS = [
  { id: "overview", label: "概览", icon: ChartPieSliceIcon },
  { id: "modules", label: "模块", icon: SquaresFourIcon },
  { id: "appearance", label: "外观", icon: PaletteIcon },
  { id: "models", label: "模型", icon: CubeIcon },
  { id: "export", label: "导出", icon: ExportIcon },
];

export type SettingsPage = JSX.Element | ((active: boolean) => JSX.Element);

function SettingsPager({
  section,
  onSection,
  pages,
}: {
  section: string;
  onSection: (value: string) => void;
  pages: Record<string, SettingsPage>;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState<{ from: string; offset: number } | null>(null);
  const select = (next: string) => {
    if (next === section) return;
    const current = stage.current?.querySelector<HTMLElement>(`[data-settings-page="${section}"]`);
    const scroller = stage.current?.closest<HTMLElement>(
      '[data-slot="scroll-shadow"], [data-slot="drawer-body"]',
    );
    const tabs = stage.current?.parentElement;
    if (scroller?.dataset.slot === "drawer-body") {
      scroller.scrollTop = 0;
    } else if (tabs && scroller) {
      const hidden = scroller.getBoundingClientRect().top - tabs.getBoundingClientRect().top;
      if (hidden > 0) scroller.scrollTop -= hidden;
    }
    const offset =
      slide?.from === next && current ? Number(gsap.getProperty(current, "xPercent")) : 0;
    setSlide({ from: section, offset });
    onSection(next);
  };

  useGSAP(
    () => {
      if (!slide) return;
      const index = (id: string) => SETTINGS.findIndex((item) => item.id === id);
      const distance = index(section) > index(slide.from) ? 100 : -100;
      const media = gsap.matchMedia();
      media.add(
        {
          reduce: "(prefers-reduced-motion: reduce)",
          motion: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          if (context.conditions?.reduce) {
            setSlide(null);
            return;
          }
          const previous = stage.current?.querySelector(`[data-settings-page="${slide.from}"]`);
          const next = stage.current?.querySelector(`[data-settings-page="${section}"]`);
          if (!previous || !next) return;
          gsap
            .timeline({
              defaults: { ease: "power2.inOut", duration: 0.36 },
              onComplete: () => setSlide(null),
            })
            .fromTo(previous, { xPercent: slide.offset }, { xPercent: -distance }, 0)
            .fromTo(next, { xPercent: slide.offset + distance }, { xPercent: 0 }, 0);
        },
      );
      return () => media.revert();
    },
    { scope: stage, dependencies: [section, slide], revertOnUpdate: true },
  );

  return (
    <Tabs selectedKey={section} onSelectionChange={(key) => select(String(key))}>
      <div className="sticky -top-1 z-20 min-w-0 bg-overlay py-1 lg:top-0 lg:bg-background lg:py-0">
        <Tabs.ListContainer>
          <Tabs.List aria-label="工作台设置分类">
            {SETTINGS.map(({ id, label, icon: Icon }) => (
              <Tabs.Tab key={id} id={id} aria-label={label} data-settings-tab={id}>
                <Icon aria-hidden="true" className="min-[22.5rem]:hidden" size={18} weight="fill" />
                <span className="max-[22.5rem]:hidden">{label}</span>
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </div>
      <div
        ref={stage}
        data-settings-pages
        data-settings-sliding={slide ? "" : undefined}
        className="grid min-w-0 grid-cols-1 items-start overflow-clip"
      >
        {SETTINGS.filter(({ id }) => id === section || id === slide?.from).map(({ id }) => {
          const page = pages[id];
          return (
            <div key={id} data-settings-page={id} className="col-start-1 row-start-1 min-w-0">
              <Tabs.Panel id={id} shouldForceMount={id !== section}>
                {typeof page === "function" ? page(id === section && !slide) : page}
              </Tabs.Panel>
            </div>
          );
        })}
      </div>
    </Tabs>
  );
}

export default function SettingsTabs({
  compact,
  importControls,
  section,
  onSection,
  options,
  update,
  onFont,
  removeFont,
  fontStatus,
  setApplyUploadedFont,
  applyUploadedFont,
  fontError,
  summary,
  selection,
  money,
  exportPanel,
  modelProps,
}: {
  compact: boolean;
  importControls?: ReactNode;
  section: string;
  onSection: (value: string) => void;
  options: Options;
  update: Update;
  onFont: (file?: File) => void;
  removeFont: (id: string) => void;
  fontStatus: string;
  setApplyUploadedFont: (value: boolean) => void;
  applyUploadedFont: boolean;
  fontError: string;
  summary: UsageSummary | null;
  selection: UsageSelection;
  money: (usd: number) => string;
  exportPanel: SettingsPage;
  modelProps: ModelConfigProps;
}) {
  const pages: Record<string, SettingsPage> = {
    overview: (
      <div className="settings-panel grid min-w-0 content-start gap-4 lg:gap-5 lg:p-5">
        <OverviewPanel
          compact={compact}
          money={money}
          options={options}
          selection={selection}
          summary={summary}
        />
        <DisplayControls compact={compact} options={options} update={update} />
        {importControls}
      </div>
    ),
    models: (
      <div className="settings-panel grid min-w-0 content-start gap-4 lg:p-5">
        <ModelConfig {...modelProps} compact={compact} />
      </div>
    ),
    appearance: (
      <div className="settings-panel grid min-w-0 content-start gap-4 lg:gap-5 lg:p-5">
        <AppearanceControls
          compact={compact}
          options={options}
          update={update}
          onFont={onFont}
          removeFont={removeFont}
          fontStatus={fontStatus}
          setApplyUploadedFont={setApplyUploadedFont}
          applyUploadedFont={applyUploadedFont}
          fontError={fontError}
        />
      </div>
    ),
    modules: (
      <div className="settings-panel grid min-w-0 content-start gap-4 lg:p-5">
        <HeaderControls options={options} update={update} />
        <ModuleControls
          compact={compact}
          options={options}
          period={selection.period}
          update={update}
        />
      </div>
    ),
    export: exportPanel,
  };
  return <SettingsPager section={section} onSection={onSection} pages={pages} />;
}
