import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import {
  Button,
  Card,
  Description,
  Disclosure,
  DisclosureGroup,
  Input,
  Label,
  Switch,
  TextField,
  Tooltip,
} from "@heroui/react";
import { ArrowDownIcon } from "@phosphor-icons/react/dist/csr/ArrowDown";
import { ArrowUpIcon } from "@phosphor-icons/react/dist/csr/ArrowUp";
import { DotsSixVerticalIcon } from "@phosphor-icons/react/dist/csr/DotsSixVertical";
import { MinusCircleIcon } from "@phosphor-icons/react/dist/csr/MinusCircle";
import { PlusIcon } from "@phosphor-icons/react/dist/csr/Plus";
import { useEffect, useState } from "react";
import {
  getReceiptLayout,
  moveModule,
  setModuleEnabled,
  type ReceiptModule,
  type UsageSelection,
} from "../domain/core.ts";
import {
  MODULE_LIMITS,
  defaultModuleTitle,
  moduleDisplayTitle,
  modulesForPeriod,
  resetModuleConfiguration,
  updateModuleConfiguration,
  type ModuleConfiguration,
} from "../domain/modules.ts";
import type { Options, Update } from "../platform/settings.ts";
import ModuleAdvancedControls from "./modules/advanced-controls.tsx";

function SortableModuleCard({
  compact,
  module,
  index,
  count,
  note,
  onMove,
  onRemove,
  onChange,
  onReset,
}: {
  compact: boolean;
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
  const actionTitle = compact ? module.label : title;
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    if (!hovered) return;
    const target = document.querySelector(
      `#receipt-preview [data-receipt-module="${CSS.escape(module.id)}"]`,
    );
    target?.setAttribute("data-highlighted", "");
    return () => target?.removeAttribute("data-highlighted");
  }, [hovered, module.id]);

  const handle = (
    <div className="touch-none">
      <Tooltip delay={0} isDisabled={isDragging}>
        <Button
          ref={handleRef}
          isIconOnly
          aria-label={`拖动排序${actionTitle}`}
          size={compact ? "lg" : "md"}
          variant="ghost"
        >
          <DotsSixVerticalIcon aria-hidden="true" size={20} weight="fill" />
        </Button>
        <Tooltip.Content>拖动排序，或按空格键拿起和放下</Tooltip.Content>
      </Tooltip>
    </div>
  );
  const titleField =
    module.id === "barcode" ? (
      <div className="grid min-w-0 gap-2">
        {!compact && <Card.Title>{module.label}</Card.Title>}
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
          {!compact && `${module.label} · `}
          {module.id === "footer" ? "主文案" : "显示名称"}
        </Label>
        <Input fullWidth placeholder={defaultModuleTitle(module)} />
        <Description>{module.description}</Description>
      </TextField>
    );
  const moveButtons = [
    { label: "上移", offset: -1, icon: ArrowUpIcon, disabled: index === 0 },
    { label: "下移", offset: 1, icon: ArrowDownIcon, disabled: index === count - 1 },
  ].map(({ label, offset, icon: Icon, disabled }) => (
    <Tooltip delay={0} key={label}>
      <Button
        isIconOnly={!compact}
        fullWidth={compact}
        size={compact ? "lg" : "sm"}
        aria-label={`${label}${actionTitle}`}
        isDisabled={disabled}
        onPress={() => onMove(offset)}
        variant={compact ? "tertiary" : "ghost"}
      >
        <Icon aria-hidden="true" size={16} weight="fill" />
        {compact && label}
      </Button>
      <Tooltip.Content>{label}一位</Tooltip.Content>
    </Tooltip>
  ));
  const removeButton = (
    <Button
      size={compact ? "lg" : "sm"}
      isIconOnly={compact}
      aria-label={`从票面移除${actionTitle}`}
      onPress={onRemove}
      variant={compact ? "ghost" : "tertiary"}
    >
      {compact ? <MinusCircleIcon aria-hidden="true" weight="fill" /> : "移除"}
    </Button>
  );
  const advanced = module.id !== "barcode" && (
    <ModuleAdvancedControls
      compact={compact}
      module={module}
      note={note}
      onChange={onChange}
      onReset={onReset}
    />
  );

  return (
    <li
      ref={ref}
      data-dragging={isDragging || undefined}
      data-module-id={module.id}
      className={`@container min-w-0 ${compact ? "rounded-2xl bg-surface-secondary p-1 hover:bg-surface-tertiary" : ""} ${isDragging ? "opacity-50" : ""}`}
      onPointerEnter={(event) => setHovered(event.pointerType !== "touch")}
      onPointerLeave={() => setHovered(false)}
      onPointerCancel={() => setHovered(false)}
    >
      {compact ? (
        <Disclosure id={module.id}>
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center">
            {handle}
            <Disclosure.Heading>
              <Button
                fullWidth
                slot="trigger"
                size="lg"
                variant="ghost"
                aria-label={`编辑${module.label}`}
              >
                <span className="min-w-0 flex-1 truncate text-start">{module.label}</span>
                <Disclosure.Indicator />
              </Button>
            </Disclosure.Heading>
            {removeButton}
          </div>
          <Disclosure.Content>
            <Disclosure.Body>
              <div className="grid min-w-0 gap-3">
                {titleField}
                <div className="grid grid-cols-2 gap-2">{moveButtons}</div>
                {advanced}
              </div>
            </Disclosure.Body>
          </Disclosure.Content>
        </Disclosure>
      ) : (
        <Card variant={hovered ? "tertiary" : "secondary"}>
          <Card.Content>
            <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 @sm:grid-cols-[auto_minmax(0,1fr)_auto]">
              {handle}
              <div className="col-span-full row-start-2 min-w-0 @sm:col-span-1 @sm:col-start-2 @sm:row-start-1">
                {titleField}
              </div>
              <div className="flex items-center justify-end gap-1">
                {moveButtons}
                {removeButton}
              </div>
            </div>
            {advanced}
          </Card.Content>
        </Card>
      )}
    </li>
  );
}

export default function ModuleControls({
  compact = false,
  options,
  period,
  update,
}: {
  compact?: boolean;
  options: Options;
  period: UsageSelection["period"];
  update: Update;
}) {
  const { modules } = options;
  const layout = getReceiptLayout(options.layout);
  const multiColumn = ["paired", "compare", "board"].includes(layout.flow);
  const visible = modulesForPeriod(modules, period);
  const enabled = visible.filter((module) => module.enabled);
  const library = visible.filter((module) => !module.enabled);
  const move = (id: string, offset: number) =>
    update({ modules: moveModule(modules, id, offset, period) });
  const list = (
    <ol className="m-0 grid min-w-0 list-none gap-2 p-0" aria-label="票面图层顺序">
      {enabled.map((module, index) => (
        <SortableModuleCard
          key={module.id}
          compact={compact}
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
  );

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
          {compact
            ? "拖动左侧手柄排序，点按模块名编辑。"
            : "拖动手柄排序，或聚焦手柄后按空格键拿起和放下，用方向键移动，Esc 取消。"}
        </p>
        <DragDropProvider
          onDragEnd={({ canceled, operation: { source } }) => {
            if (!canceled && isSortable(source) && source.index !== source.initialIndex) {
              move(String(source.id), source.index - source.initialIndex);
            }
          }}
        >
          {compact ? <DisclosureGroup>{list}</DisclosureGroup> : list}
        </DragDropProvider>
      </section>
      {library.length > 0 && (
        <section aria-label="模块库" className="@container grid min-w-0 gap-3">
          <h2 className="m-0 text-base font-medium">模块库</h2>
          <ul
            className={`m-0 grid min-w-0 list-none gap-2 p-0 ${compact ? "grid-cols-2 @min-[440px]:grid-cols-3 @min-[600px]:grid-cols-4" : ""}`}
          >
            {library.map((module) => {
              const label = compact ? module.label : moduleDisplayTitle(module);
              const addButton = (
                <Button
                  size={compact ? "lg" : "sm"}
                  fullWidth={compact}
                  variant="secondary"
                  aria-label={`添加${label}`}
                  onPress={() => update({ modules: setModuleEnabled(modules, module.id, true) })}
                >
                  {compact ? (
                    <>
                      <PlusIcon aria-hidden="true" weight="fill" />
                      <span className="min-w-0 truncate text-sm">{label}</span>
                    </>
                  ) : (
                    "添加"
                  )}
                </Button>
              );
              return (
                <li key={module.id} className="min-w-0">
                  {compact ? (
                    addButton
                  ) : (
                    <Card variant="secondary">
                      <Card.Content>
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <div className="grid min-w-0 gap-1 wrap-anywhere">
                            <Card.Title>{label}</Card.Title>
                            <Card.Description>{module.description}</Card.Description>
                          </div>
                          {addButton}
                        </div>
                      </Card.Content>
                    </Card>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
