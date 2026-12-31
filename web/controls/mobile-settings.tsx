import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, Drawer } from "@heroui/react";
import { XIcon } from "@phosphor-icons/react/dist/csr/X";
import { SETTINGS } from "./settings-tabs.tsx";

const compactScreen = matchMedia("(width < 64rem)");

function subscribe(listener: () => void) {
  compactScreen.addEventListener("change", listener);
  return () => compactScreen.removeEventListener("change", listener);
}

export function useCompactWorkspace() {
  return useSyncExternalStore(subscribe, () => compactScreen.matches);
}

export default function MobileSettings({
  children,
  onSection,
  saveStatus,
}: {
  children: ReactNode;
  onSection: (section: string) => void;
  saveStatus: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <nav
        aria-label="小票工具"
        className="fixed inset-x-0 bottom-0 z-40 bg-background/95 pt-2 pr-[max(.25rem,env(safe-area-inset-right))] pb-[calc(.5rem+env(safe-area-inset-bottom))] pl-[max(.25rem,env(safe-area-inset-left))] shadow-[0_-1px_0_var(--separator)] backdrop-blur-xl [@media(prefers-reduced-transparency:reduce)]:bg-background"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {SETTINGS.map(({ id, label, icon: Icon }) => (
            <Button
              key={id}
              aria-haspopup="dialog"
              data-settings-open={id}
              fullWidth
              size="lg"
              variant="ghost"
              onPress={() => {
                onSection(id);
                setOpen(true);
              }}
            >
              <span className="grid justify-items-center text-xs leading-4">
                <Icon aria-hidden="true" weight="fill" />
                {label}
              </span>
            </Button>
          ))}
        </div>
      </nav>
      <Drawer.Backdrop isOpen={open} onOpenChange={setOpen}>
        <Drawer.Content placement="bottom">
          <Drawer.Dialog>
            <Drawer.Handle />
            <Drawer.Header>
              <div className="mx-auto flex w-full max-w-[39.5rem] items-center gap-3 pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]">
                <Drawer.Heading>小票设置</Drawer.Heading>
                <span
                  className="min-w-0 flex-1 text-right text-xs wrap-anywhere text-muted"
                  role="status"
                >
                  {saveStatus}
                </span>
                <Button slot="close" isIconOnly aria-label="关闭设置" size="lg" variant="tertiary">
                  <XIcon aria-hidden="true" weight="fill" />
                </Button>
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
    </>
  );
}
