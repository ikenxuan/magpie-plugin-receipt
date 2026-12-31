import { Accordion, Description, Input, Label, TextField } from "@heroui/react";
import type { Options, Update } from "../platform/settings.ts";

export default function HeaderControls({ options, update }: { options: Options; update: Update }) {
  return (
    <section aria-label="票头文案" className="@container min-w-0">
      <Accordion variant="surface">
        <Accordion.Item id="receipt-heading-copy">
          <Accordion.Heading>
            <Accordion.Trigger>
              票头文案
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body>
              <div className="grid min-w-0 grid-cols-1 gap-3 @min-[272px]:max-lg:grid-cols-2 lg:gap-4">
                <TextField
                  fullWidth
                  value={options.brand}
                  maxLength={40}
                  onChange={(brand) => update({ brand })}
                >
                  <Label>店面名称</Label>
                  <Input fullWidth placeholder="MAGPIE GATEWAY" />
                  <Description>显示在小票顶部。</Description>
                </TextField>
                <TextField
                  fullWidth
                  value={options.receiptTitle}
                  maxLength={40}
                  onChange={(receiptTitle) => update({ receiptTitle })}
                >
                  <Label>小票标题</Label>
                  <Input fullWidth placeholder="按周期命名" />
                  <Description>留空则按统计周期自动命名。</Description>
                </TextField>
              </div>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </section>
  );
}
