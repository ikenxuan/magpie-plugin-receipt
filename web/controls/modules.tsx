import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { Button, Card, Description, Input, Label, Switch, TextField, Tooltip } from "@heroui/react";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/csr/ArrowDown";
import { ArrowUpIcon } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { DotsSixVerticalIcon } from "@phosphor-icons/react/dist/csr/DotsSixVertical";
import { useEffect, useState } from "react";
import {
  getReceiptLayout,
  moveModule,
  setModuleEnabled,
  type ReceiptModule,
} from "../domain/core.ts";
import {
  MODULE_LIMITS,
  defaultModuleTitle,
  moduleDisplayTitle,
  resetModuleConfiguration,
  updateModuleConfiguration,
  type ModuleConfiguration,
} from "../domain/modules.ts";
import type { Options, Update } from "../platform/settings.ts";
import ModuleAdvancedControls from "./modules/advanced-controls.tsx";

function SortableModuleCard({
  module,
  index,
  count,
  note,
  onMove,
  onRemove,
  onChange,
  onReset,
}: {
  module: ReceiptModule;
  index: number;
  count: number;
  onMove: (offset: number) => void;
  onRemove: () => void;
  note: string;
  onChange: (patch: ModuleConfiguration) => void;
  onReset: () => void;
}) {
  const { ref, handleRef, isDragging } = useSortable({
    id: module.id,
    index,
    transition: { idle: true },
  });
  const title = moduleDisplayTitle(module);
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!hovered) return;
    const target = document.querySelector(
      `#receipt-preview [data-receipt-module="${CSS.escape(module.id)}"]`,
    );
    target?.setAttribute("data-highlighted", "");
    return () => target?.removeAttribute("data-highlighted");
  }, [hovered, module.id]);

  return (
    <li
      ref={ref}
      data-dragging={isDragging || undefined}
      data-module-id={module.id}
      className={`@container min-w-0 ${isDragging ? "opacity-50" : ""}`}
      onPointerEnter={(event) => setHovered(event.pointerType !== "touch")}
      onPointerLeave={() => setHovered(false)}
      onPointerCancel={() => setHovered(false)}
    >
      <Card variant={hovered ? "tertiary" : "secondary"}>
        <Card.Content>
          <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 @sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <div className="touch-none">
              <Tooltip delay={0} isDisabled={isDragging}>
                <Button ref={handleRef} isIconOnly aria-label={`拖动排序${title}`} variant="ghost">
                  <DotsSixVerticalIcon aria-hidden="true" size={20} weight="fill" />
                </Button>
                <Tooltip.Content>拖动排序，或按空格键拿起和放下</Tooltip.Content>
              </Tooltip>
            </div>
            <div className="col-span-full row-start-2 min-w-0 @sm:col-span-1 @sm:col-start-2 @sm:row-start-1">
              {module.id === "barcode" ? (
                <div className="grid min-w-0 gap-2">
                  <Card.Title>{module.label}</Card.Title>
                  <Switch
                    isSelected={module.appearance?.showBarcodeValue !== false}
                    onChange={(showBarcodeValue) => onChange({ appearance: { showBarcodeValue } })}
                  >
                    <Switch.Content>
                      <Switch.Control>
                        <Switch.Thumb />
                      </Switch.Control>
                      显示条码编号
                    </Switch.Content>
                  </Switch>
                </div>
              ) : (
                <TextField
                  fullWidth
                  value={title}
                  onChange={(title) => onChange({ title })}
                  maxLength={MODULE_LIMITS.title}
                >
                  <Label>
                    {module.label} · {module.id === "footer" ? "主文案" : "显示名称"}
                  </Label>
                  <Input fullWidth placeholder={defaultModuleTitle(module)} />
                  <Description>{module.description}</Description>
                </TextField>
              )}
            </div>
            <div className="flex items-center justify-end gap-1">
              <Tooltip delay={0}>
                <Button
                  isIconOnly
                  size="sm"
                  aria-label={`上移${title}`}
                  isDisabled={index === 0}
                  onPress={() => onMove(-1)}
                  variant="ghost"
                >
                  <ArrowUpIcon aria-hidden="true" size={16} weight="fill" />
                </Button>
                <Tooltip.Content>上移一位</Tooltip.Content>
              </Tooltip>
              <Tooltip delay={0}>
                <Button
                  isIconOnly
                  size="sm"
                  aria-label={`下移${title}`}
                  isDisabled={index === count - 1}
                  onPress={() => onMove(1)}
                  variant="ghost"
                >
                  <ArrowDownIcon aria-hidden="true" size={16} weight="fill" />
                </Button>
                <Tooltip.Content>下移一位</Tooltip.Content>
              </Tooltip>
              <Button
                size="sm"
                aria-label={`从票面移除${title}`}
                onPress={onRemove}
                variant="tertiary"
              >
                移除
              </Button>
            </div>
          </div>
          {module.id !== "barcode" && (
            <ModuleAdvancedControls
              module={module}
              note={note}
              onChange={onChange}
              onReset={onReset}
            />
          )}
        </Card.Content>
      </Card>
    </li>
  );
}

export default function ModuleControls({ options, update }: { options: Options; update: Update }) {
  const { modules } = options;
  const layout = getReceiptLayout(options.layout);
  const multiColumn = ["paired", "compare", "board"].includes(layout.flow);
  const enabled = modules.filter((module) => module.enabled);
  const library = modules.filter((module) => !module.enabled);
  const move = (id: string, offset: number) => update({ modules: moveModule(modules, id, offset) });

  return (
    <>
      <section aria-label="已启用模块" className="grid min-w-0 gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-base font-medium">已启用模块</h2>
          <span className="text-xs text-muted">
            {layout.name} · {multiColumn ? "从左到右，逐行排列" : "从上到下排列"}
          </span>
        </div>
        <p className="m-0 text-xs text-muted">
          拖动手柄排序，或聚焦手柄后按空格键拿起和放下，用方向键移动，Esc 取消。
        </p>
        <DragDropProvider
          onDragEnd={({ canceled, operation: { source } }) => {
            if (!canceled && isSortable(source) && source.index !== source.initialIndex) {
              move(String(source.id), source.index - source.initialIndex);
            }
          }}
        >
          <ol className="m-0 grid min-w-0 list-none gap-2 p-0" aria-label="票面图层顺序">
            {enabled.map((module, index) => (
              <SortableModuleCard
                key={module.id}
                module={module}
                index={index}
                count={enabled.length}
                note={options.note}
                onMove={(offset) => move(module.id, offset)}
                onRemove={() => update({ modules: setModuleEnabled(modules, module.id, false) })}
                onChange={(patch) =>
                  update({
                    modules: modules.map((item) =>
                      item.id === module.id ? updateModuleConfiguration(item, patch) : item,
                    ),
                  })
                }
                onReset={() =>
                  update({
                    modules: modules.map((item) =>
                      item.id === module.id ? resetModuleConfiguration(item) : item,
                    ),
                  })
                }
              />
            ))}
          </ol>
        </DragDropProvider>
      </section>
      {library.length > 0 && (
        <section aria-label="模块库" className="grid min-w-0 gap-3">
          <h2 className="m-0 text-base font-medium">模块库</h2>
          <ul className="m-0 grid min-w-0 list-none gap-2 p-0">
            {library.map((module) => (
              <li key={module.id} className="min-w-0">
                <Card variant="secondary">
                  <Card.Content>
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <div className="grid min-w-0 gap-1 wrap-anywhere">
                        <Card.Title>{moduleDisplayTitle(module)}</Card.Title>
                        <Card.Description>{module.description}</Card.Description>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        aria-label={`添加${moduleDisplayTitle(module)}`}
                        onPress={() =>
                          update({ modules: setModuleEnabled(modules, module.id, true) })
                        }
                      >
                        添加
                      </Button>
                    </div>
                  </Card.Content>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
