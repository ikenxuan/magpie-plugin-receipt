export type ThemeMode = "light" | "dark";
export type ReceiptLayout =
  | "classic"
  | "ledger"
  | "editorial"
  | "terminal"
  | "compact"
  | "centered"
  | "bold"
  | "minimal"
  | "thermal"
  | "retro"
  | "modern"
  | "arcade";

export type ReceiptTheme = {
  id: string;
  name: string;
  description: string;
  layout: ReceiptLayout;
  fontId: string;
  light: { paper: string; ink: string; accent: string };
  dark: { paper: string; ink: string; accent: string };
};

export const RECEIPT_THEMES: ReceiptTheme[] = [
  {
    id: "classic",
    name: "经典热敏",
    description: "清楚紧凑的标准票据",
    layout: "classic",
    fontId: "ibm-plex-mono",
    light: { paper: "#fffdf7", ink: "#282821", accent: "#a64e36" },
    dark: { paper: "#191915", ink: "#f5f0e8", accent: "#e28b68" },
  },
  {
    id: "ledger",
    name: "蓝墨账本",
    description: "规整横线与账本数字",
    layout: "ledger",
    fontId: "jetbrains-mono",
    light: { paper: "#f4f8fd", ink: "#192a41", accent: "#315f9c" },
    dark: { paper: "#111a27", ink: "#e7effa", accent: "#87b4f5" },
  },
  {
    id: "editorial",
    name: "编辑部",
    description: "衬线标题与留白层次",
    layout: "editorial",
    fontId: "instrument-serif",
    light: { paper: "#fbf5ed", ink: "#35251f", accent: "#9b4b37" },
    dark: { paper: "#211916", ink: "#f1e5dc", accent: "#df8c6e" },
  },
  {
    id: "terminal",
    name: "终端绿",
    description: "终端风格的单色明细",
    layout: "terminal",
    fontId: "workbench",
    light: { paper: "#f1f7f0", ink: "#1c3528", accent: "#27764e" },
    dark: { paper: "#101b15", ink: "#d9f2df", accent: "#70d491" },
  },
  {
    id: "compact",
    name: "轻量收据",
    description: "窄边距与高密度列印",
    layout: "compact",
    fontId: "inconsolata",
    light: { paper: "#f7f7f5", ink: "#25292c", accent: "#39707a" },
    dark: { paper: "#16191b", ink: "#e8eceb", accent: "#78b7c0" },
  },
  {
    id: "centered",
    name: "居中展签",
    description: "居中标题与对称的重点金额",
    layout: "centered",
    fontId: "instrument-sans",
    light: { paper: "#fff9f1", ink: "#382c26", accent: "#a35a39" },
    dark: { paper: "#1d1916", ink: "#f5ece4", accent: "#e3a07a" },
  },
  {
    id: "bold",
    name: "醒目报表",
    description: "加重标题与醒目的金额层级",
    layout: "bold",
    fontId: "share-tech-mono",
    light: { paper: "#f4f4f4", ink: "#202020", accent: "#bf3f32" },
    dark: { paper: "#171717", ink: "#f0f0f0", accent: "#f07c6e" },
  },
  {
    id: "minimal",
    name: "留白极简",
    description: "收起装饰线，保持宽松留白",
    layout: "minimal",
    fontId: "sometype-mono",
    light: { paper: "#ffffff", ink: "#242424", accent: "#4d657d" },
    dark: { paper: "#141414", ink: "#ededed", accent: "#9db9d4" },
  },
  {
    id: "thermal",
    name: "点阵打印",
    description: "点线分隔与热敏纸风格",
    layout: "thermal",
    fontId: "dot-gothic-16",
    light: { paper: "#faf8f2", ink: "#342f28", accent: "#75603d" },
    dark: { paper: "#1d1b17", ink: "#eee8dc", accent: "#d0b47c" },
  },
  {
    id: "retro",
    name: "复古打字机",
    description: "打字机字面与旧式票据层级",
    layout: "retro",
    fontId: "courier-prime",
    light: { paper: "#f8f1e2", ink: "#382d20", accent: "#855b2c" },
    dark: { paper: "#211b13", ink: "#efe4d0", accent: "#d3a66c" },
  },
  {
    id: "modern",
    name: "现代清单",
    description: "简洁对齐与低干扰分区",
    layout: "modern",
    fontId: "space-mono",
    light: { paper: "#f4f7f8", ink: "#202a30", accent: "#397687" },
    dark: { paper: "#141a1d", ink: "#e8eff1", accent: "#7ec1d2" },
  },
  {
    id: "arcade",
    name: "像素街机",
    description: "像素字体标题与游戏机点缀",
    layout: "arcade",
    fontId: "fusion-pixel",
    light: { paper: "#f8f4ff", ink: "#2d2444", accent: "#7958b5" },
    dark: { paper: "#191526", ink: "#eee8ff", accent: "#b69be9" },
  },
];

export function getReceiptTheme(themeId: string | undefined): ReceiptTheme | undefined {
  return RECEIPT_THEMES.find((theme) => theme.id === themeId);
}

export function getReceiptPalette(themeId: string | undefined, mode: ThemeMode | undefined) {
  const theme = getReceiptTheme(themeId);
  return theme ? theme[mode === "dark" ? "dark" : "light"] : null;
}
