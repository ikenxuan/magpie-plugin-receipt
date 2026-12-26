import { useRef, useState, type JSX } from "react";
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { Tabs } from "@heroui/react";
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
  { id: "overview", label: "概览" },
  { id: "modules", label: "模块" },
  { id: "appearance", label: "外观" },
  { id: "models", label: "模型" },
  { id: "export", label: "导出" },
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
    const scroller = stage.current?.closest<HTMLElement>('[data-slot="scroll-shadow"]');
    const tabs = stage.current?.parentElement;
    if (tabs && scroller) {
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
      <div className="sticky top-0 z-20 min-w-0 bg-background">
        <Tabs.ListContainer>
          <Tabs.List aria-label="工作台设置分类">
            {SETTINGS.map((item) => (
              <Tabs.Tab key={item.id} id={item.id} data-settings-tab={item.id}>
                {item.label}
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
      <div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5">
        <OverviewPanel money={money} options={options} selection={selection} summary={summary} />
        <DisplayControls options={options} update={update} />
      </div>
    ),
    models: (
      <div className="settings-panel grid min-w-0 content-start gap-4 p-4 sm:p-5">
        <ModelConfig {...modelProps} />
      </div>
    ),
    appearance: (
      <div className="settings-panel grid min-w-0 content-start gap-5 p-4 sm:p-5">
        <AppearanceControls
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
      <div className="settings-panel grid min-w-0 content-start gap-4 p-4 sm:p-5">
        <HeaderControls options={options} update={update} />
        <ModuleControls options={options} update={update} />
      </div>
    ),
    export: exportPanel,
  };
  return <SettingsPager section={section} onSection={onSection} pages={pages} />;
}
