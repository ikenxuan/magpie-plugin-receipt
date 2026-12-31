import { useSyncExternalStore, type ReactNode } from "react";
import { Button, Drawer } from "@heroui/react";
import { SlidersHorizontalIcon } from "@phosphor-icons/react/dist/csr/SlidersHorizontal";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";

const compactScreen = matchMedia("(width < 64rem)");

function subscribe(listener: () => void) {
  compactScreen.addEventListener("change", listener);
  return () => compactScreen.removeEventListener("change", listener);
}

export function useCompactWorkspace() {
  return useSyncExternalStore(subscribe, () => compactScreen.matches);
}

export default function MobileSettings({
  actions,
  children,
  layoutLabel,
  dataStatus,
  saveStatus,
}: {
  actions: ReactNode;
  children: ReactNode;
  layoutLabel: string;
  dataStatus: string;
  saveStatus: string;
}) {
  return (
    <Drawer>
      <Button
        isIconOnly
        data-settings-open
        aria-label="打开小票设置"
        aria-haspopup="dialog"
        size="lg"
        variant="primary"
      >
        <SlidersHorizontalIcon aria-hidden="true" weight="fill" />
      </Button>
      <Drawer.Backdrop>
        <Drawer.Content placement="bottom">
          <Drawer.Dialog>
            <Drawer.Handle />
            <Drawer.Header>
              <div className="mx-auto grid w-full max-w-[39.5rem] gap-1.5 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <Drawer.Heading>费用工作台</Drawer.Heading>
                    <span className="block text-xs text-muted tabular-nums">{layoutLabel}</span>
                  </div>
                  {actions}
                  <Button
                    slot="close"
                    isIconOnly
                    aria-label="关闭设置"
                    size="lg"
                    variant="tertiary"
                  >
                    <XIcon aria-hidden="true" weight="fill" />
                  </Button>
                </div>
                <div className="flex flex-wrap justify-between gap-x-2 text-xs wrap-anywhere text-muted">
                  <span id="last-updated" aria-live="polite">
                    {dataStatus}
                  </span>
                  <span role="status">{saveStatus}</span>
                </div>
              </div>
            </Drawer.Header>
            <Drawer.Body>
              <div
                id="editor"
                className="sidebar mx-auto max-w-[39.5rem] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-foreground"
              >
                {children}
              </div>
            </Drawer.Body>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
