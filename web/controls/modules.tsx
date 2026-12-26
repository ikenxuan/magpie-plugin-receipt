import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { Button, Card, Description, Input, Label, NumberField, TextField } from "@heroui/react";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/csr/ArrowDown";
import { ArrowUpIcon } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { DotsSixVerticalIcon } from "@phosphor-icons/react/dist/csr/DotsSixVertical";
import { moveModule, setModuleEnabled, type ReceiptModule } from "../domain/core.ts";
import type { Options, Update } from "../platform/settings.ts";

function SortableModuleCard({ module, index, count, onMove, onRemove, onRename }: {
  module: ReceiptModule;
  index: number;
  count: number;
  onMove(offset: number): void;
  onRemove(): void;
  onRename(title: string): void;
}) {
  const { ref, handleRef, isDragging } = useSortable({ id: module.id, index, transition: { idle: true } });
  const title = module.title || module.label;

  return <li ref={ref} data-dragging={isDragging || undefined} data-module-id={module.id} className={`@container min-w-0 ${isDragging ? "opacity-50" : ""}`}>
    <Card variant="secondary">
      <Card.Content>
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 @sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div className="touch-none">
            <Button ref={handleRef} isIconOnly aria-label={`拖动排序${title}`} variant="ghost">
              <DotsSixVerticalIcon aria-hidden="true" size={20} weight="fill" />
            </Button>
          </div>
          <div className="col-span-full row-start-2 min-w-0 @sm:col-span-1 @sm:col-start-2 @sm:row-start-1">
            <TextField fullWidth value={module.title ?? module.label} onChange={onRename} maxLength={48}>
              <Label>{module.label} · 显示名称</Label>
              <Input fullWidth placeholder={module.label} />
              <Description>{module.description}</Description>
            </TextField>
          </div>
          <div className="flex items-center justify-end gap-1">
            <Button isIconOnly size="sm" aria-label={`上移${title}`} isDisabled={index === 0} onPress={() => onMove(-1)} variant="ghost">
              <ArrowUpIcon aria-hidden="true" size={16} weight="fill" />
            </Button>
            <Button isIconOnly size="sm" aria-label={`下移${title}`} isDisabled={index === count - 1} onPress={() => onMove(1)} variant="ghost">
              <ArrowDownIcon aria-hidden="true" size={16} weight="fill" />
            </Button>
            <Button size="sm" aria-label={`从票面移除${title}`} onPress={onRemove} variant="tertiary">移除</Button>
          </div>
        </div>
      </Card.Content>
    </Card>
  </li>;
}

export default function ModuleControls({ options, update }: { options: Options; update: Update }) {
  const { modules } = options;
  const enabled = modules.filter((module) => module.enabled);
  const library = modules.filter((module) => !module.enabled);
  const move = (id: string, offset: number) => update({ modules: moveModule(modules, id, offset) });

  return <>
    <section aria-label="已启用模块" className="grid min-w-0 gap-3">
      <h2 className="m-0 text-base font-medium">已启用模块</h2>
      <p className="m-0 text-xs text-muted">拖动手柄排序，或聚焦手柄后按空格键拿起和放下，用方向键移动，Esc 取消。</p>
      <DragDropProvider onDragEnd={({ canceled, operation: { source } }) => {
        if (!canceled && isSortable(source) && source.index !== source.initialIndex) {
          move(String(source.id), source.index - source.initialIndex);
        }
      }}>
        <ol className="m-0 grid min-w-0 list-none gap-2 p-0" aria-label="票面图层顺序">
          {enabled.map((module, index) => <SortableModuleCard key={module.id} module={module} index={index} count={enabled.length}
            onMove={(offset) => move(module.id, offset)}
            onRemove={() => update({ modules: setModuleEnabled(modules, module.id, false) })}
            onRename={(title) => update({ modules: modules.map((item) => item.id === module.id ? { ...item, title } : item) })}
          />)}
        </ol>
      </DragDropProvider>
    </section>
    {library.length > 0 && <section aria-label="模块库" className="grid min-w-0 gap-3">
      <h2 className="m-0 text-base font-medium">模块库</h2>
      <ul className="m-0 grid min-w-0 list-none gap-2 p-0">
        {library.map((module) => <li key={module.id} className="min-w-0">
          <Card variant="secondary">
            <Card.Content>
              <div className="flex min-w-0 items-center justify-between gap-2">
                <div className="grid min-w-0 gap-1 wrap-anywhere">
                  <Card.Title>{module.title || module.label}</Card.Title>
                  <Card.Description>{module.description}</Card.Description>
                </div>
                <Button size="sm" variant="secondary" aria-label={`添加${module.title || module.label}`}
                  onPress={() => update({ modules: setModuleEnabled(modules, module.id, true) })}>添加</Button>
              </div>
            </Card.Content>
          </Card>
        </li>)}
      </ul>
    </section>}
    {enabled.some((module) => module.id === "barcode") && <NumberField minValue={64} maxValue={240} value={options.barcodeHeight}
      onChange={(barcodeHeight) => update({ barcodeHeight: Math.max(64, Math.min(240, barcodeHeight || 128)) })}>
      <Label>条形码高度 · px</Label>
      <NumberField.Group><NumberField.DecrementButton /><NumberField.Input /><NumberField.IncrementButton /></NumberField.Group>
    </NumberField>}
  </>;
}
